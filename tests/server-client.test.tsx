import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  createNavigation,
  createTypedTranslations,
  I18nMessages,
  I18nProvider,
  useFormatter,
  useLocale,
  useTranslations,
} from "../src/client.js";
import type { MessageDictionary } from "../src/index.js";
import { pickMessages } from "../src/index.js";
import { createTranslator as createLiteTranslator } from "../src/lite.js";
import {
  I18nProvider as LiteI18nProvider,
  useFormatter as useLiteFormatter,
  useTranslations as useLiteTranslations,
} from "../src/lite-client.js";
import { createServerI18n as createLiteServerI18n } from "../src/lite-server.js";
import {
  createFormatter,
  createServerI18n,
  getLocale,
  getT,
  getTranslations,
} from "../src/server.js";

const DICTIONARIES = {
  en: {
    nav: {
      home: "Home",
      pricing: "Pricing",
    },
    hero: {
      title: "Ship faster in {count, plural, one {# locale} other {# locales}}",
      note: "Built with <strongTag>zero deps</strongTag>.",
    },
    billing: {
      summary: "{seats, plural, =0 {No seats} one {# seat} other {# seats}} selected",
    },
  },
  de: {
    nav: {
      home: "Startseite",
      pricing: "Preise",
    },
    hero: {
      title: "Schneller ausliefern in {count, plural, one {# Sprache} other {# Sprachen}}",
      note: "Gebaut mit <strongTag>null Abhängigkeiten</strongTag>.",
    },
    billing: {
      summary: "{seats, plural, =0 {Keine Plätze} one {# Platz} other {# Plätze}} gewählt",
    },
  },
  fr: {
    nav: {
      home: "Accueil",
      pricing: "Tarifs",
    },
    hero: {
      title: "Livrez plus vite en {count, plural, one {# langue} other {# langues}}",
      note: "Construit avec <strongTag>zéro dépendance</strongTag>.",
    },
    billing: {
      summary: "{seats, plural, =0 {Aucun siège} one {# siège} other {# sièges}} sélectionné",
    },
  },
} as const;

type AppMessages = typeof DICTIONARIES.en;

const useAppT = createTypedTranslations<AppMessages>();

function BillingCard() {
  const locale = useLocale();
  const tNav = useAppT("nav");
  const tBilling = useTranslations("billing");
  const fmt = useFormatter();
  return (
    <div>
      {`${locale}|${tNav("home")}|${tBilling("summary", { seats: 2 })}|${fmt.number(4200)}`}
    </div>
  );
}

function LocaleProbe() {
  return <span>{useLocale()}</span>;
}

function LiteCard() {
  const t = useLiteTranslations("billing");
  const fmt = useLiteFormatter();
  return <span>{`${t("summary", { seats: 2 })}|${fmt.number(4200)}`}</span>;
}

describe("fast-i18n/server", () => {
  test("createServerI18n loads, caches, slices, and formats with React 19 rich keys", async () => {
    let loads = 0;
    const i18n = createServerI18n<AppMessages, readonly ["en", "de", "fr"]>({
      defaultLocale: "en",
      locales: ["en", "de", "fr"] as const,
      loadMessages(locale) {
        loads += 1;
        return Promise.resolve({ default: DICTIONARIES[locale] as unknown as AppMessages });
      },
    });

    expect(i18n.normalizeLocale("de")).toBe("de");
    expect(i18n.normalizeLocale("es")).toBe("en");
    expect(await i18n.getLocale()).toBe("en");

    const tDe = await i18n.getT({ locale: "de", namespace: "hero" });
    expect(tDe("title", { count: 3 })).toBe("Schneller ausliefern in 3 Sprachen");

    // Second call hits cache (no extra loadMessages call)
    const tDeAgain = await i18n.getTranslations({ locale: "de", namespace: "nav" });
    expect(tDeAgain("pricing")).toBe("Preise");
    expect(loads).toBe(1);

    const clientSlice = await i18n.getClientMessages("fr", ["nav"]);
    expect(clientSlice).toEqual({ nav: { home: "Accueil", pricing: "Tarifs" } });

    const fmt = await i18n.getFormatter({ locale: "de" });
    expect(fmt.dateTime(new Date("2026-03-15T12:00:00Z"), { dateStyle: "long" })).toBe(
      "15. März 2026",
    );
    expect(fmt.number(12_500)).toBe("12.500");

    // React 19 rich rendering via server translator emits zero key warnings
    const warnings: string[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) => warnings.push(args.map(String).join(" "));
    try {
      const html = renderToString(
        createElement(
          "p",
          null,
          tDe.rich("note", {
            strongTag: chunks => createElement("strong", null, chunks),
          }),
        ),
      );
      expect(html).toContain("<strong>null Abhängigkeiten</strong>");
    } finally {
      console.error = origError;
    }
    expect(warnings).toEqual([]);
  });

  test("failed loadMessages promise is evicted from cache so subsequent calls recover", async () => {
    let attempts = 0;
    const i18n = createServerI18n<AppMessages, readonly ["en", "de"]>({
      defaultLocale: "en",
      locales: ["en", "de"] as const,
      loadMessages(locale) {
        attempts += 1;
        if (attempts === 1) {
          return Promise.reject(new Error("transient failure"));
        }
        return Promise.resolve(DICTIONARIES[locale] as unknown as AppMessages);
      },
    });

    await expect(i18n.getMessages("en")).rejects.toThrow("transient failure");
    const recovered = await i18n.getMessages("en");
    expect(recovered.nav.home).toBe("Home");
    expect(attempts).toBe(2);
  });

  test("standalone getTranslations, getT, getLocale, and createFormatter work cleanly", async () => {
    expect(await getLocale({ defaultLocale: "fr", locales: ["en", "fr"] as const })).toBe("fr");

    const t = await getTranslations({
      locale: "en",
      messages: Promise.resolve(DICTIONARIES.en as unknown as MessageDictionary),
      namespace: "billing",
    });
    expect(t("summary", { seats: 0 })).toBe("No seats selected");

    const tAlias = await getT({
      locale: "fr",
      messages: DICTIONARIES.fr as unknown as MessageDictionary,
      namespace: "nav",
    });
    expect(tAlias("home")).toBe("Accueil");

    const fmt = createFormatter("fr");
    expect(fmt.dateTime(new Date("2026-01-05T12:00:00Z"))).toBe("5 janv. 2026");
  });
});

describe("fast-i18n/client", () => {
  test("I18nProvider, I18nMessages deep-merge, useTranslations, useLocale, and useFormatter render cleanly", () => {
    const rootSlice = pickMessages(DICTIONARIES.de as unknown as MessageDictionary, ["nav"]);
    const routeSlice = pickMessages(DICTIONARIES.de as unknown as MessageDictionary, ["billing"]);

    const html = renderToString(
      <I18nProvider
        defaultLocale="en"
        locale="de"
        locales={["en", "de", "fr"] as const}
        messages={rootSlice}
      >
        <I18nMessages messages={routeSlice}>
          <BillingCard />
        </I18nMessages>
      </I18nProvider>,
    );

    expect(html).toContain("de|Startseite|2 Plätze gewählt|4.200");
    // Root slice was not mutated by I18nMessages
    expect(rootSlice.billing).toBeUndefined();
  });

  test("I18nProvider falls back to defaultLocale for invalid locale and hooks throw outside provider", () => {
    const html = renderToString(
      <I18nProvider
        defaultLocale="en"
        locale="invalid"
        locales={["en", "de"] as const}
        messages={{}}
      >
        <LocaleProbe />
      </I18nProvider>,
    );
    expect(html).toContain("en");

    expect(() => renderToString(<LocaleProbe />)).toThrow(
      "next-fast-i18n client hooks require an enclosing <I18nProvider>",
    );
  });

  test("createNavigation builds typed pathname helpers and localizes Link hrefs safely", () => {
    const navFalse = createNavigation({
      defaultLocale: "en",
      locales: ["en", "de", "fr"] as const,
      trailingSlash: false,
    });
    expect(navFalse.getPathname({ href: "/pricing", locale: "de" })).toBe("/de/pricing");
    expect(navFalse.getPathname({ href: "/de/pricing", locale: "en" })).toBe("/pricing");
    expect(navFalse.getPathname({ href: "//evil.com", locale: "fr" })).toBe("//evil.com");

    const linkHtml = renderToString(
      <I18nProvider
        defaultLocale="en"
        locale="de"
        locales={["en", "de", "fr"] as const}
        messages={{}}
      >
        <div>
          <navFalse.Link href="/pricing">Pricing</navFalse.Link>
          <navFalse.Link href="/pricing" locale="fr">
            Tarifs
          </navFalse.Link>
          <navFalse.Link href="//evil.com">External</navFalse.Link>
        </div>
      </I18nProvider>,
    );
    expect(linkHtml).toContain('href="/de/pricing"');
    expect(linkHtml).toContain('href="/fr/pricing"');
    expect(linkHtml).toContain('href="//evil.com"');

    const navTrue = createNavigation({
      defaultLocale: "en",
      locales: ["en", "de"] as const,
      trailingSlash: true,
    });
    expect(navTrue.getPathname({ href: "/", locale: "de" })).toBe("/de/");
    expect(navTrue.getPathname({ href: "/?q=1", locale: "de" })).toBe("/de/?q=1");
  });

  test("next-fast-i18n/lite core, client, and server subpaths work and share I18nProvider context", async () => {
    const liteT = createLiteTranslator({
      locale: "fr",
      messages: DICTIONARIES.fr as unknown as MessageDictionary,
      namespace: "billing",
    });
    expect(liteT("summary", { seats: 0 })).toBe("Aucun siège sélectionné");
    expect(liteT("summary", { seats: 1 })).toBe("1 siège sélectionné");
    expect(liteT("summary", { seats: 1200 })).toBe("1\u202f200 sièges sélectionné");
    const liteSinglePass = createLiteTranslator({
      locale: "en",
      messages: { issues: "{count, plural, other {# issues in {repo}}}" },
    });
    expect(liteSinglePass("issues", { count: 5, repo: "C# / #1" })).toBe("5 issues in C# / #1");

    const liteI18n = createLiteServerI18n<AppMessages, readonly ["en", "de", "fr"]>({
      defaultLocale: "en",
      locales: ["en", "de", "fr"] as const,
      loadMessages: locale => DICTIONARIES[locale] as unknown as AppMessages,
    });
    const tDe = await liteI18n.getT({ locale: "de", namespace: "hero" });
    expect(tDe("title", { count: 3 })).toBe("Schneller ausliefern in 3 Sprachen");
    const fmtDe = await liteI18n.getFormatter({ locale: "de" });
    expect(fmtDe.number(12_500)).toBe("12.500");

    const html = renderToString(
      <LiteI18nProvider
        defaultLocale="en"
        locale="de"
        locales={["en", "de", "fr"] as const}
        messages={DICTIONARIES.de as unknown as MessageDictionary}
      >
        <LiteCard />
      </LiteI18nProvider>,
    );
    expect(html).toContain("2 Plätze gewählt|4.200");
  });
});
