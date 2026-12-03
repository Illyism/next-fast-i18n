import { describe, expect, test } from "bun:test";
import {
  createFormatter as createNextIntlFormatter,
  createTranslator as createNextIntlTranslator,
} from "next-intl";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import type { MessageAt, MessageDictionary, MessageKey, NamespaceKey } from "../src/index.js";
import {
  createFormatter,
  createTranslator,
  formatDateLong,
  formatDateMedium,
  formatInteger,
  formatMessage,
  formatRichMessage,
  hasLocale,
  mergeMessages,
  pickMessages,
  resolvePath,
} from "../src/index.js";
import { keyRichElement } from "../src/server.js";

const SAMPLE_MESSAGES = {
  en: {
    common: {
      brand: "Acme Cloud",
      greeting: "Welcome back, {name}",
      missingVar: "Hello {first} {last}",
      stats:
        "{count, plural, =0 {No deployments} one {# deployment} other {# deployments}} in {region}",
      items: "{count, plural, one {# item} other {# items}}",
      terms: "Read our <link>terms of service</link> and <privacy>privacy policy</privacy>.",
      verify: "We sent a code to <mail>{email}</mail>. It expires in {minutes} min.",
    },
    nested: {
      deep: {
        label: "Deep value",
      },
      extra: {
        a: "Alpha",
        b: "Beta",
      },
    },
    plain01: "Value 01",
    plain02: "Value 02",
    plain03: "Value 03",
    plain04: "Value 04",
    plain05: "Value 05",
    plain06: "Value 06",
    plain07: "Value 07",
    plain08: "Value 08",
    plain09: "Value 09",
    plain10: "Value 10",
    plain11: "Value 11",
    plain12: "Value 12",
    plain13: "Value 13",
    plain14: "Value 14",
  },
  de: {
    common: {
      brand: "Acme Cloud",
      greeting: "Willkommen zurück, {name}",
      stats:
        "{count, plural, =0 {Keine Deployments} one {# Deployment} other {# Deployments}} in {region}",
      items: "{count, plural, one {# Eintrag} other {# Einträge}}",
      terms: "Lies unsere <link>AGB</link> und <privacy>Datenschutzerklärung</privacy>.",
      verify: "Code gesendet an <mail>{email}</mail>. Gültig für {minutes} Min.",
    },
  },
  fr: {
    common: {
      brand: "Acme Cloud",
      greeting: "Bon retour, {name}",
      stats:
        "{count, plural, =0 {Aucun déploiement} one {# déploiement} other {# déploiements}} dans {region}",
      items: "{count, plural, one {# élément} other {# éléments}}",
      terms: "Consultez nos <link>conditions</link> et notre <privacy>confidentialité</privacy>.",
      verify: "Code envoyé à <mail>{email}</mail>. Valable {minutes} min.",
    },
  },
  it: {
    common: {
      brand: "Acme Cloud",
      greeting: "Bentornato, {name}",
      items: "{count, plural, one {# elemento} other {# elementi}}",
    },
  },
} as const;

type EnMessages = typeof SAMPLE_MESSAGES.en;

describe("fast-i18n core translator", () => {
  test("resolves plain keys, adaptive flattening past threshold, and missing key fallbacks", () => {
    const t = createTranslator({
      locale: "en",
      messages: SAMPLE_MESSAGES.en as unknown as MessageDictionary,
    });

    // Trigger more than FLATTEN_MISS_THRESHOLD (12) distinct misses to exercise flattening path
    for (let i = 1; i <= 14; i += 1) {
      const id = String(i).padStart(2, "0");
      expect(t(`plain${id}`)).toBe(`Value ${id}`);
    }
    // Second pass hits flattened slots cache
    expect(t("plain01")).toBe("Value 01");
    expect(t("nested.deep.label")).toBe("Deep value");
    expect(t("does.not.exist")).toBe("does.not.exist");

    const tNs = createTranslator({
      locale: "en",
      messages: SAMPLE_MESSAGES.en as unknown as MessageDictionary,
      namespace: "common",
    });
    expect(tNs("brand")).toBe("Acme Cloud");
    expect(tNs("missingKey")).toBe("common.missingKey");
  });

  test("interpolates variables and preserves placeholders when values are omitted or nullish", () => {
    const t = createTranslator({
      locale: "en",
      messages: SAMPLE_MESSAGES.en as unknown as MessageDictionary,
      namespace: "common",
    });

    expect(t("greeting", { name: "Ada" })).toBe("Welcome back, Ada");
    expect(t("missingVar", { first: "Ada", last: undefined })).toBe("Hello Ada {last}");
    expect(t("missingVar", { first: "Ada", last: null })).toBe("Hello Ada {last}");
    // Calling dynamic key without values AFTER compilation must still return raw template
    expect(t("greeting")).toBe("Welcome back, {name}");
    expect(formatMessage("Plain text", "en", { a: 1 })).toBe("Plain text");
    expect(formatMessage("Count: {count}", "en", { count: 42 })).toBe("Count: 42");
    // Single-pass plural # substitution must not rewrite # inside variable values or escaped '#
    expect(
      formatMessage("{count, plural, other {# issues in {repo}}}", "en", {
        count: 5,
        repo: "C# / #1",
      }),
    ).toBe("5 issues in C# / #1");
    expect(
      formatMessage("{count, plural, other {Rank '#' in {repo} (# total)}}", "en", {
        count: 1200,
        repo: "C#",
      }),
    ).toBe("Rank # in C# (1,200 total)");
  });

  test("matches next-intl parity on ICU plurals (=0, one, other, #, French 0 -> one, grouping)", () => {
    const locales = ["en", "de", "fr", "it"] as const;
    const counts = [0, 1, 2, 1000, 10_000];

    for (const locale of locales) {
      const dict = SAMPLE_MESSAGES[locale] as unknown as MessageDictionary;
      const fastT = createTranslator({ locale, messages: dict, namespace: "common" });
      const refT = createNextIntlTranslator({
        locale,
        messages: dict as Record<string, Record<string, string>>,
        namespace: "common",
      });

      for (const count of counts) {
        expect(fastT("items", { count })).toBe(refT("items", { count }));
      }
    }

    // Explicit locale-specific assertions
    const tFr = createTranslator({
      locale: "fr",
      messages: SAMPLE_MESSAGES.fr as unknown as MessageDictionary,
      namespace: "common",
    });
    expect(tFr("items", { count: 0 })).toBe("0 élément");
    expect(tFr("items", { count: 1 })).toBe("1 élément");
    expect(tFr("items", { count: 1234 })).toBe("1\u202f234 éléments");
    expect(tFr("stats", { count: 0, region: "eu-central" })).toBe(
      "Aucun déploiement dans eu-central",
    );
    expect(tFr("stats", { count: 1, region: "eu-central" })).toBe("1 déploiement dans eu-central");
    expect(tFr("stats", { count: 1200, region: "eu-central" })).toBe(
      "1\u202f200 déploiements dans eu-central",
    );

    // Cross-locale WeakMap bucket sharing: French translator over English dictionary
    const crossLocaleT = createTranslator({
      locale: "fr",
      messages: SAMPLE_MESSAGES.en as unknown as MessageDictionary,
      namespace: "common",
    });
    expect(crossLocaleT("items", { count: 0 })).toBe("0 item");
    expect(crossLocaleT("items", { count: 1200 })).toBe("1\u202f200 items");
  });

  test("t.rich() renders React 19 elements with zero missing-key warnings and matches next-intl", () => {
    const warnings: string[] = [];
    const origError = console.error;
    const origWarn = console.warn;
    console.error = (...args: unknown[]) => warnings.push(args.map(String).join(" "));
    console.warn = (...args: unknown[]) => warnings.push(args.map(String).join(" "));

    try {
      for (const locale of ["en", "de", "fr"] as const) {
        const dict = SAMPLE_MESSAGES[locale] as unknown as MessageDictionary;
        const t = createTranslator({
          locale,
          messages: dict,
          namespace: "common",
          wrapRichNode: keyRichElement,
        });
        const refT = createNextIntlTranslator({
          locale,
          messages: dict as Record<string, Record<string, string>>,
          namespace: "common",
        });

        // String-returning rich handlers match next-intl identically
        const strResult = t.rich("terms", {
          link: chunks => `[L:${chunks.join("")}]`,
          privacy: chunks => `[P:${chunks.join("")}]`,
        });
        const refResult = refT.rich("terms", {
          link: chunks => `[L:${String(chunks)}]`,
          privacy: chunks => `[P:${String(chunks)}]`,
        });
        expect(strResult).toBe(refResult as string);

        // React 19 renderToString produces zero missing-key warnings
        const termsNode = t.rich("terms", {
          link: chunks => createElement("a", { href: "/terms" }, chunks),
          privacy: chunks => createElement("a", { href: "/privacy" }, chunks),
        });
        const html1 = renderToString(createElement("p", null, termsNode));
        expect(html1).toContain('href="/terms"');
        expect(html1).toContain('href="/privacy"');

        const verifyNode = t.rich("verify", {
          email: "founder@acme.dev",
          mail: chunks => createElement("strong", null, chunks),
          minutes: 10,
        });
        const html2 = renderToString(createElement("p", null, verifyNode));
        expect(html2).toContain("<strong>founder@acme.dev</strong>");
        expect(html2).toContain("10");

        // Missing handler preserves literal tag
        expect(t.rich("terms", {})).toContain("<link>");
        // Omitting values returns raw template
        expect(t.rich("terms")).toBe(String((dict.common as MessageDictionary).terms));
      }
    } finally {
      console.error = origError;
      console.warn = origWarn;
    }

    expect(warnings.filter(w => /key/iu.test(w))).toEqual([]);
    expect(
      formatRichMessage("Click <cta>here</cta>", "en", {
        cta: chunks => `[${chunks.join("")}]`,
      }),
    ).toBe("Click [here]");
  });

  test("t.raw() and t.has() inspect strings and nested objects accurately", () => {
    const t = createTranslator({
      locale: "en",
      messages: SAMPLE_MESSAGES.en as unknown as MessageDictionary,
    });
    expect(t.has("common.brand")).toBe(true);
    expect(t.has("nested.deep")).toBe(true);
    expect(t.has("nested.missing")).toBe(false);
    expect(t.raw("common.brand")).toBe("Acme Cloud");
    expect(t.raw("nested.deep")).toEqual({ label: "Deep value" });
    expect(t.raw("nested.missing")).toBeUndefined();
  });

  test("blocks prototype pollution in resolvePath, translator, mergeMessages, and pickMessages", () => {
    const dict = SAMPLE_MESSAGES.en as unknown as MessageDictionary;
    const t = createTranslator({ locale: "en", messages: dict });

    for (const key of [
      "constructor",
      "__proto__",
      "prototype",
      "toString",
      "valueOf",
      "hasOwnProperty",
      "common.constructor",
      "common.__proto__.polluted",
    ]) {
      expect(resolvePath(dict, key)).toBeUndefined();
      expect(t.has(key)).toBe(false);
      expect(t.raw(key)).toBeUndefined();
      expect(t(key)).toBe(key);
    }

    // Parsed JSON containing literal "__proto__" key cannot pollute Object.prototype
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"bad":"1"},"safe":{"ok":"true"}}',
    ) as MessageDictionary;
    const merged = mergeMessages({ base: "1" }, hostile);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.hasOwn(merged, "__proto__")).toBe(false);
    expect(Object.hasOwn(merged, "constructor")).toBe(false);
    expect(resolvePath(merged, "safe.ok")).toBe("true");

    const picked = pickMessages(hostile, ["__proto__", "constructor", "safe.ok"]);
    expect(Object.hasOwn(picked, "__proto__")).toBe(false);
    expect(resolvePath(picked, "safe.ok")).toBe("true");

    expect(hasLocale(["en", "de", "fr"] as const, "constructor")).toBe(false);
    expect(hasLocale(["en", "de", "fr"] as const, "de")).toBe(true);
  });

  test("pickMessages and mergeMessages deep-merge overlapping sub-namespaces without mutating inputs", () => {
    const source = structuredClone(SAMPLE_MESSAGES.en) as unknown as MessageDictionary;
    const snapshot = JSON.stringify(source);

    const sliceA = pickMessages(source, ["nested.deep", "nested.extra.a"]);
    const sliceB = pickMessages(source, ["nested.extra.b", "common.brand"]);
    const overlapping = pickMessages(source, ["nested", "nested.extra.a"]);
    const merged = mergeMessages(sliceA, sliceB);

    const t = createTranslator({ locale: "en", messages: merged });
    expect(t("nested.deep.label")).toBe("Deep value");
    expect(t("nested.extra.a")).toBe("Alpha");
    expect(t("nested.extra.b")).toBe("Beta");
    expect(t("common.brand")).toBe("Acme Cloud");

    // Inputs were never mutated
    expect(JSON.stringify(source)).toBe(snapshot);
    expect(resolvePath(sliceA, "nested.extra.b")).toBeUndefined();
    expect(resolvePath(sliceB, "nested.deep")).toBeUndefined();
    expect(resolvePath(overlapping, "nested.extra.b")).toBe("Beta");
  });

  test("deterministic CLDR formatDateMedium, formatDateLong, and formatInteger avoid #418 drift", () => {
    const locales = ["en", "de", "fr", "it"] as const;
    for (const loc of locales) {
      const intlFmt = new Intl.DateTimeFormat(loc, {
        dateStyle: "medium",
        timeZone: "UTC",
      });
      for (let month = 0; month < 12; month += 1) {
        const d = new Date(Date.UTC(2026, month, 18, 12));
        expect(formatDateMedium(d, loc)).toBe(intlFmt.format(d));
      }
    }

    const mar = new Date("2026-03-15T12:00:00Z");
    expect(formatDateLong(mar, "en-US")).toBe("March 15, 2026");
    expect(formatDateLong(mar, "de-DE")).toBe("15. März 2026");
    expect(formatDateLong(mar, "fr-FR")).toBe("15 mars 2026");
    expect(formatDateLong(mar, "it-IT")).toBe("15 marzo 2026");

    expect(formatInteger(0, "en")).toBe("0");
    expect(formatInteger(-0, "en")).toBe("0");
    expect(formatInteger(999, "en")).toBe("999");
    expect(formatInteger(1_234_567, "en")).toBe("1,234,567");
    expect(formatInteger(1_234_567, "de")).toBe("1.234.567");
    expect(formatInteger(1_234_567, "fr")).toBe("1\u202f234\u202f567");
    expect(formatInteger(1234, "it")).toBe("1234");
    expect(formatInteger(12_345, "it")).toBe("12.345");
    expect(formatInteger(-4200, "en")).toBe("-4,200");
    expect(formatInteger(Number.NaN, "en")).toBe("NaN");
  });

  test("TS7 depth-bounded MessageKey and NamespaceKey compile cleanly without TS2589", () => {
    type RootKey = MessageKey<EnMessages>;
    type RootNs = NamespaceKey<EnMessages>;
    type CommonKey = MessageKey<MessageAt<EnMessages, "common">>;

    const validKey: RootKey = "nested.deep.label";
    const validNs: RootNs = "nested.extra";
    const validCommon: CommonKey = "greeting";

    // Deeply nested 8-level object terminates cleanly at depth bound without TS2589
    type Deep8 = {
      l1: { l2: { l3: { l4: { l5: { l6: { l7: { l8: string } } } } } } };
    };
    type DeepNs = NamespaceKey<Deep8>;
    const deepNs: DeepNs = "l1.l2.l3.l4.l5";

    expect(validKey).toBe("nested.deep.label");
    expect(validNs).toBe("nested.extra");
    expect(validCommon).toBe("greeting");
    expect(deepNs).toBe("l1.l2.l3.l4.l5");
  });

  test("matches next-intl across 12 locales on full ICU (6-form plurals, offset, select, selectordinal, number/date/time, escaping, nested rich)", () => {
    const icuMessages: MessageDictionary = {
      apostrophe: "It's a sunny day",
      doubleApostrophe: "It''s a sunny day",
      escapedBrace: "'{'literal'}'",
      escapedRange: "'{notVar} stays literal' and {var}",
      pluralOffset:
        "{count, plural, offset:1 =0 {Nobody} =1 {You} one {You and # other} other {You and # others}}",
      pluralAr:
        "{count, plural, zero {لا يوجد} one {عنصر واحد} two {عنصران} few {# عناصر} many {# عنصراً} other {# عنصر}}",
      pluralPl: "{count, plural, one {# plik} few {# pliki} many {# plików} other {# pliku}}",
      pluralRu: "{count, plural, one {# файл} few {# файла} many {# файлов} other {# файла}}",
      pluralFr: "{count, plural, one {# élément} many {# d''éléments} other {# éléments}}",
      select: "{gender, select, male {He} female {She} other {They}} joined",
      selectNested:
        "{gender, select, male {{count, plural, one {He has # item} other {He has # items}}} other {{count, plural, one {They have # item} other {They have # items}}}}",
      ordinal: "{rank, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} place",
      numDefault: "Total: {n, number}",
      numInt: "Int: {n, number, integer}",
      numPct: "Share: {n, number, percent}",
      numEur: "Price: {n, number, ::currency/EUR}",
      numCompact: "Views: {n, number, ::compact-short}",
      dateDefault: "On {d, date}",
      dateShort: "On {d, date, short}",
      dateMedium: "On {d, date, medium}",
      dateLong: "On {d, date, long}",
      dateFull: "On {d, date, full}",
      timeShort: "At {d, time, short}",
      timeMedium: "At {d, time, medium}",
      richNested: "Click <bold>our <link>{label}</link></bold> now",
      richInPlural: "{count, plural, one {<bold>#</bold> item} other {<bold>#</bold> items}}",
    };

    const locales = [
      "en",
      "de",
      "fr",
      "it",
      "es",
      "pl",
      "ru",
      "ar",
      "ja",
      "zh",
      "pt",
      "nl",
    ] as const;
    const counts = [0, 1, 2, 3, 5, 11, 21, 22, 100, 1000, 1_000_000];
    const sampleDate = new Date("2026-03-15T14:30:45Z");
    const sampleNow = new Date("2026-03-15T12:00:00Z");

    for (const locale of locales) {
      const fastT = createTranslator({ locale, messages: icuMessages, timeZone: "UTC" });
      const refT = createNextIntlTranslator({
        locale,
        messages: icuMessages as Record<string, string>,
        timeZone: "UTC",
      });

      expect(fastT("apostrophe")).toBe(refT("apostrophe"));
      expect(fastT("doubleApostrophe")).toBe(refT("doubleApostrophe"));
      expect(fastT("escapedBrace")).toBe(refT("escapedBrace"));
      expect(fastT("escapedRange", { var: "OK" })).toBe(refT("escapedRange", { var: "OK" }));

      for (const count of counts) {
        expect(fastT("pluralOffset", { count })).toBe(refT("pluralOffset", { count }));
        expect(fastT("pluralAr", { count })).toBe(refT("pluralAr", { count }));
        expect(fastT("pluralPl", { count })).toBe(refT("pluralPl", { count }));
        expect(fastT("pluralRu", { count })).toBe(refT("pluralRu", { count }));
        expect(fastT("pluralFr", { count })).toBe(refT("pluralFr", { count }));
        expect(fastT("ordinal", { rank: count })).toBe(refT("ordinal", { rank: count }));
      }

      for (const gender of ["male", "female", "other", "constructor", "__proto__"]) {
        expect(fastT("select", { gender })).toBe(refT("select", { gender }));
      }
      expect(fastT("selectNested", { count: 1, gender: "male" })).toBe(
        refT("selectNested", { count: 1, gender: "male" }),
      );
      expect(fastT("selectNested", { count: 3, gender: "other" })).toBe(
        refT("selectNested", { count: 3, gender: "other" }),
      );

      for (const n of [0, 1234.56, 0.425, 12_500]) {
        expect(fastT("numDefault", { n })).toBe(refT("numDefault", { n }));
        expect(fastT("numInt", { n })).toBe(refT("numInt", { n }));
        expect(fastT("numPct", { n })).toBe(refT("numPct", { n }));
        expect(fastT("numEur", { n })).toBe(refT("numEur", { n }));
        expect(fastT("numCompact", { n })).toBe(refT("numCompact", { n }));
      }

      for (const k of [
        "dateDefault",
        "dateShort",
        "dateMedium",
        "dateLong",
        "dateFull",
        "timeShort",
        "timeMedium",
      ] as const) {
        expect(fastT(k, { d: sampleDate })).toBe(refT(k, { d: sampleDate }));
      }

      const richHandlers = {
        bold: (c: unknown) => `[B:${Array.isArray(c) ? c.join("") : String(c)}]`,
        label: "docs",
        link: (c: unknown) => `[L:${Array.isArray(c) ? c.join("") : String(c)}]`,
      };
      expect(fastT.rich("richNested", richHandlers as never)).toBe(
        refT.rich("richNested", richHandlers as never) as string,
      );
      expect(fastT.markup("richNested", richHandlers as never)).toBe(
        refT.markup("richNested", richHandlers as never) as string,
      );
      expect(
        fastT.rich("richInPlural", {
          bold: (c: unknown) => `[B:${Array.isArray(c) ? c.join("") : String(c)}]`,
          count: 3,
        } as never),
      ).toBe(
        refT.rich("richInPlural", {
          bold: (c: unknown) => `[B:${Array.isArray(c) ? c.join("") : String(c)}]`,
          count: 3,
        } as never) as string,
      );

      const fastF = createFormatter(locale, { now: sampleNow, timeZone: "UTC" });
      const refF = createNextIntlFormatter({ locale, now: sampleNow, timeZone: "UTC" });
      expect(fastF.relativeTime(sampleDate)).toBe(refF.relativeTime(sampleDate));
      expect(fastF.list(["A", "B", "C"])).toBe(refF.list(["A", "B", "C"]));
      expect(fastF.dateTimeRange(sampleNow, sampleDate)).toBe(
        refF.dateTimeRange(sampleNow, sampleDate),
      );
      expect(fastF.number(1234.5, { currency: "EUR", style: "currency" })).toBe(
        refF.number(1234.5, { currency: "EUR", style: "currency" }),
      );
      expect(formatDateMedium(sampleDate, locale)).toBe(
        new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(
          sampleDate,
        ),
      );
    }
  });
});
