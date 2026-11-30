#!/usr/bin/env bun
/**
 * Reproducible benchmark suite: next-intl (default & precompiled) vs next-fast-i18n.
 * Run: bun run bench
 */
import fs from "node:fs";
import path from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
// biome-ignore lint/correctness/noUndeclaredDependencies: transitive dependency of next-intl used to benchmark precompile mode
import compileIcuMinify from "icu-minify/compile";
import {
  createTranslator as createNextIntlTranslator,
  NextIntlClientProvider,
  useFormatter as useNextIntlFormatter,
  useTranslations as useNextIntlTranslations,
} from "next-intl";
import React, { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  I18nProvider,
  useFormatter as useFastFormatter,
  useTranslations as useFastTranslations,
} from "../src/client.js";
import type { MessageDictionary, Translator } from "../src/index.js";
import {
  createTranslator as createFastTranslator,
  formatDateMedium,
  pickMessages,
} from "../src/index.js";
import { createLocaleProxy } from "../src/proxy.js";
import { keyRichElement } from "../src/server.js";
import type { BenchLocale, ParityLocale } from "./fixtures.js";
import {
  BENCH_LOCALES,
  buildBenchmarkMessages,
  CROSS_NAMESPACES,
  CROSS_SITE_CALLS,
  DIRECTORY_DYNAMIC_CALLS,
  FULL_ICU_CALLS,
  FULL_ICU_MESSAGES,
  PARITY_LOCALES,
} from "./fixtures.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const FORMAT_ONLY_PATH = path.resolve(
  ROOT,
  "node_modules/use-intl/dist/esm/production/format-message/format-only.js",
);

const RICH_TAG_REGEX = /<[a-zA-Z][\w-]*>/u;
const VAR_EXTRACT_REGEX = /\{(?<name>\w+)(?:,\s*plural,)?/gu;
const TAG_EXTRACT_REGEX = /<(?<tag>[a-zA-Z][\w-]*)>/gu;

// Build an authentic next-intl precompile module (exact plugin alias to format-only)
async function loadNextIntlPrecompiled() {
  const tmpIn = path.join(ROOT, ".tmp-next-intl-precompile-entry.ts");
  const tmpOut = path.join(ROOT, ".tmp-next-intl-precompile-bundle.mjs");
  fs.writeFileSync(
    tmpIn,
    `export { createTranslator } from "use-intl/core";
export { IntlProvider, useTranslations, useFormatter } from "use-intl/react";\n`,
  );
  try {
    const res = await Bun.build({
      entrypoints: [tmpIn],
      external: ["react", "react-dom"],
      minify: true,
      plugins: [
        {
          name: "next-intl-precompile-alias",
          setup(build) {
            build.onResolve({ filter: /^use-intl\/format-message$/u }, () => ({
              path: FORMAT_ONLY_PATH,
            }));
          },
        },
      ],
      target: "bun",
    });
    if (!res.success) {
      throw new Error(`Failed to build precompiled next-intl shim: ${res.logs.join("\n")}`);
    }
    fs.writeFileSync(tmpOut, await res.outputs[0].text());
    const mod = (await import(`${tmpOut}?t=${Date.now()}`)) as {
      IntlProvider: React.ComponentType<Record<string, unknown>>;
      createTranslator: (opts: Record<string, unknown>) => AnyTranslator;
      useFormatter: () => { number: (v: number, o?: Intl.NumberFormatOptions) => string };
      useTranslations: (ns?: string) => AnyTranslator;
    };
    return mod;
  } finally {
    fs.rmSync(tmpIn, { force: true });
    fs.rmSync(tmpOut, { force: true });
  }
}

function precompileTree(node: unknown): unknown {
  if (typeof node === "string") {
    return compileIcuMinify(node);
  }
  if (node && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = precompileTree(v);
    }
    return out;
  }
  return node;
}

const MESSAGES_BY_LOCALE = Object.fromEntries(
  BENCH_LOCALES.map(locale => [locale, buildBenchmarkMessages(locale)]),
) as Record<BenchLocale, MessageDictionary>;

const PRECOMPILED_BY_LOCALE = Object.fromEntries(
  BENCH_LOCALES.map(locale => [locale, precompileTree(MESSAGES_BY_LOCALE[locale])]),
) as Record<BenchLocale, MessageDictionary>;

const RAW_JSON_BY_LOCALE = Object.fromEntries(
  BENCH_LOCALES.map(locale => [locale, JSON.stringify(MESSAGES_BY_LOCALE[locale])]),
) as Record<BenchLocale, string>;

const PRECOMPILED_JSON_BY_LOCALE = Object.fromEntries(
  BENCH_LOCALES.map(locale => [locale, JSON.stringify(PRECOMPILED_BY_LOCALE[locale])]),
) as Record<BenchLocale, string>;

const FULL_ICU_PRECOMPILED = Object.fromEntries(
  PARITY_LOCALES.map(locale => [locale, precompileTree(FULL_ICU_MESSAGES[locale])]),
) as Record<ParityLocale, MessageDictionary>;

const FULL_ICU_RAW_JSON = Object.fromEntries(
  PARITY_LOCALES.map(locale => [locale, JSON.stringify(FULL_ICU_MESSAGES[locale])]),
) as Record<ParityLocale, string>;

const FULL_ICU_PRECOMPILED_JSON = Object.fromEntries(
  PARITY_LOCALES.map(locale => [locale, JSON.stringify(FULL_ICU_PRECOMPILED[locale])]),
) as Record<ParityLocale, string>;

function assertEqual(label: string, actual: unknown, expected: unknown): void {
  if (actual !== expected && JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `Parity check failed (${label}): ${JSON.stringify(actual)} !== ${JSON.stringify(expected)}`,
    );
  }
}

function collectPlainLeaves(node: unknown, prefix = "", out: string[] = []): string[] {
  if (typeof node === "string") {
    if (!(node.includes("{") || RICH_TAG_REGEX.test(node))) {
      out.push(prefix);
    }
    return out;
  }
  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      collectPlainLeaves(value, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

const DIRECTORY_PLAIN_KEYS = collectPlainLeaves(MESSAGES_BY_LOCALE.en.directory);
const PAGE_CALLS_PER_LOCALE = DIRECTORY_PLAIN_KEYS.length + DIRECTORY_DYNAMIC_CALLS.length;

type AnyTranslator = {
  (key: string, values?: Record<string, unknown>): string;
  raw: (key: string) => unknown;
  rich: (key: string, values?: Record<string, unknown>) => unknown;
};

type TranslatorFactory = (opts: {
  locale: string;
  messages: MessageDictionary;
  namespace?: string;
  timeZone?: string;
}) => AnyTranslator;

const nextIntlFactory: TranslatorFactory = opts =>
  createNextIntlTranslator(opts as never) as unknown as AnyTranslator;
const nextIntlPrecompileMod = await loadNextIntlPrecompiled();
const nextIntlPrecompileFactory: TranslatorFactory = opts =>
  nextIntlPrecompileMod.createTranslator(opts as never);
const fastI18nFactory: TranslatorFactory = opts =>
  createFastTranslator(opts) as unknown as AnyTranslator;

// ── Step 1: Exhaustive Parity & Safety Verification BEFORE timing ────────────
function sampleVarValue(name: string): string | number {
  if (name === "count") return 3;
  if (name === "year") return 2026;
  return `VAL_${name}`;
}

function verifyLeaf(
  locale: BenchLocale,
  key: string,
  node: string,
  fastT: Translator,
  refT: ReturnType<typeof createNextIntlTranslator>,
): number {
  const vars: Record<string, string | number> = {};
  for (const m of node.matchAll(VAR_EXTRACT_REGEX)) {
    const name = m.groups?.name;
    if (name) vars[name] = sampleVarValue(name);
  }
  const tags = [...node.matchAll(TAG_EXTRACT_REGEX)].map(m => m.groups?.tag ?? "");
  if (tags.length > 0) {
    const fastVals: Record<string, unknown> = { ...vars };
    const refVals: Record<string, unknown> = { ...vars };
    for (const tag of tags) {
      fastVals[tag] = (c: string[]) => `[${tag}:${c.join("")}]`;
      refVals[tag] = (c: unknown) => `[${tag}:${Array.isArray(c) ? c.join("") : String(c)}]`;
    }
    assertEqual(
      `${locale}/${key} rich`,
      fastT.rich(key, fastVals as never),
      refT.rich(key as never, refVals as never),
    );
    return 1;
  }
  if (node.includes(", plural,")) {
    let checks = 0;
    for (const count of [0, 1, 2, 1000, 10_000]) {
      const v = { ...vars, count };
      assertEqual(
        `${locale}/${key} plural=${count}`,
        fastT(key, v),
        refT(key as never, v as never),
      );
      checks += 1;
    }
    return checks;
  }
  if (node.includes("{")) {
    assertEqual(`${locale}/${key} var`, fastT(key, vars), refT(key as never, vars as never));
    return 1;
  }
  assertEqual(`${locale}/${key} plain`, fastT(key), refT(key as never));
  return 1;
}

function walkVerify(
  node: unknown,
  prefix: string,
  locale: BenchLocale,
  fastT: Translator,
  refT: ReturnType<typeof createNextIntlTranslator>,
): number {
  if (typeof node === "string") {
    return verifyLeaf(locale, prefix, node, fastT, refT);
  }
  if (!node || typeof node !== "object") return 0;
  let count = 0;
  for (const [k, v] of Object.entries(node)) {
    count += walkVerify(v, prefix ? `${prefix}.${k}` : k, locale, fastT, refT);
  }
  return count;
}

let verifiedChecks = 0;
for (const locale of BENCH_LOCALES) {
  const dict = MESSAGES_BY_LOCALE[locale];
  const fastT = createFastTranslator({ locale, messages: dict });
  const refT = createNextIntlTranslator({
    locale,
    messages: dict as Record<string, Record<string, string>>,
  }) as unknown as ReturnType<typeof createNextIntlTranslator>;
  verifiedChecks += walkVerify(dict, "", locale, fastT, refT);
}

// Verify 10-locale Full ICU parity against BOTH next-intl default and precompile
for (const locale of PARITY_LOCALES) {
  const fastT = fastI18nFactory({
    locale,
    messages: FULL_ICU_MESSAGES[locale],
    timeZone: "UTC",
  });
  const refT = nextIntlFactory({
    locale,
    messages: FULL_ICU_MESSAGES[locale],
    timeZone: "UTC",
  });
  const preT = nextIntlPrecompileFactory({
    locale,
    messages: FULL_ICU_PRECOMPILED[locale],
    timeZone: "UTC",
  });
  for (const call of FULL_ICU_CALLS) {
    const actual =
      call.type === "rich" ? fastT.rich(call.key, call.values) : fastT(call.key, call.values);
    const expected =
      call.type === "rich" ? refT.rich(call.key, call.values) : refT(call.key, call.values);
    const preVal =
      call.type === "rich" ? preT.rich(call.key, call.values) : preT(call.key, call.values);
    assertEqual(`10-loc/${locale}/${call.key} vs default`, actual, expected);
    assertEqual(`10-loc/${locale}/${call.key} vs precompile`, actual, preVal);
    verifiedChecks += 2;
  }
}

// Verify React 19 t.rich zero key warnings + CLDR dates + proxy rules
const reactWarnings: string[] = [];
const origError = console.error;
console.error = (...args: unknown[]) => reactWarnings.push(args.map(String).join(" "));
const reactT = createFastTranslator({
  locale: "en",
  messages: MESSAGES_BY_LOCALE.en,
  namespace: "analytics",
  wrapRichNode: keyRichElement,
});
renderToString(
  createElement(
    "p",
    null,
    reactT.rich("checkout.p3", {
      directory: c => createElement("a", { href: "/directory" }, c),
      payments: c => createElement("a", { href: "/payments" }, c),
      reports: c => createElement("a", { href: "/reports" }, c),
    }),
  ),
);
console.error = origError;
assertEqual("React 19 rich zero key warnings", reactWarnings.length, 0);

for (const loc of BENCH_LOCALES) {
  const intlFmt = new Intl.DateTimeFormat(loc, { dateStyle: "medium", timeZone: "UTC" });
  for (let m = 0; m < 12; m += 1) {
    const d = new Date(Date.UTC(2026, m, 18, 12));
    assertEqual(`formatDateMedium(${loc}, m=${m})`, formatDateMedium(d, loc), intlFmt.format(d));
  }
}

const proxyTrue = createLocaleProxy({
  defaultLocale: "en",
  locales: BENCH_LOCALES,
  trailingSlash: true,
});
assertEqual("proxy /en -> 308 /", proxyTrue.resolve("/en"), {
  location: "/",
  pathname: "/",
  status: 308,
  type: "redirect",
});
assertEqual("proxy /english/ boundary", proxyTrue.resolve("/english/").type, "rewrite");

console.log(
  `Parity verification PASS: ${verifiedChecks} checks across ${PARITY_LOCALES.length} locales (default & precompile), 48 CLDR dates, React 19 rich keys`,
);

// ── Step 2: 3-Way Order-Bias-Free Interleaved Benchmarks (median of 7 trials) ──
function runPage(t: AnyTranslator): number {
  let acc = 0;
  for (const k of DIRECTORY_PLAIN_KEYS) {
    acc += t(k).length;
  }
  for (const [k, v] of DIRECTORY_DYNAMIC_CALLS) {
    acc += t(k, v).length;
  }
  return acc;
}

function runSparse(t: AnyTranslator): number {
  let acc = 0;
  acc += t("badge").length;
  acc += t("navLabel").length;
  acc += t("backToIndex").length;
  acc += t("rankingsTitle", { count: 9 }).length;
  acc += t("resultsCount", { count: 4 }).length;
  return acc;
}

function runCross(getNs: (ns: string) => AnyTranslator, skipRaw = false): number {
  let acc = 0;
  for (const item of CROSS_SITE_CALLS) {
    const t = getNs(item.ns);
    if (item.type === "rich") {
      const o = t.rich(item.key, item.values);
      acc += Array.isArray(o) ? o.join("").length : String(o).length;
    } else if (item.type === "raw") {
      if (!skipRaw) {
        acc += String(t.raw(item.key)).length;
      }
    } else {
      acc += t(item.key, item.values).length;
    }
  }
  return acc;
}

function runFullIcu(t: AnyTranslator): number {
  let acc = 0;
  for (const call of FULL_ICU_CALLS) {
    if (call.type === "rich") {
      const o = t.rich(call.key, call.values);
      acc += Array.isArray(o) ? o.join("").length : String(o).length;
    } else {
      acc += t(call.key, call.values).length;
    }
  }
  return acc;
}

function makeFreshPool<TLoc extends string>(
  locales: readonly TLoc[],
  jsonByLocale: Record<TLoc, string>,
  count: number,
): Record<TLoc, MessageDictionary[]> {
  return Object.fromEntries(
    locales.map(loc => [
      loc,
      Array.from({ length: count }, () => JSON.parse(jsonByLocale[loc]) as MessageDictionary),
    ]),
  ) as Record<TLoc, MessageDictionary[]>;
}

interface LatencyBenchmarkResult {
  fastMaxUs: number;
  fastMinUs: number;
  fastUs: number;
  id: string;
  name: string;
  nextIntlMaxUs: number;
  nextIntlMinUs: number;
  nextIntlPrecompileMaxUs: number;
  nextIntlPrecompileMinUs: number;
  nextIntlPrecompileUs: number;
  nextIntlUs: number;
  shortLabel: string;
  speedup: number;
  speedupVsPrecompile: number;
  subtitle: string;
}

function runInterleaved3(
  meta: { id: string; name: string; shortLabel: string; subtitle: string },
  runners: readonly [
    { fn: () => void; label: string },
    { fn: () => void; label: string },
    { fn: () => void; label: string },
  ],
  {
    iterations,
    warmup,
    opsPerIteration = 4,
    trials = 7,
  }: {
    iterations: number;
    warmup: number;
    opsPerIteration?: number;
    trials?: number;
  },
): LatencyBenchmarkResult {
  for (const r of runners) {
    for (let i = 0; i < warmup; i += 1) {
      r.fn();
    }
  }

  const samples: [number[], number[], number[]] = [[], [], []];
  const perms: readonly (readonly [number, number, number])[] = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
    [0, 2, 1],
    [2, 1, 0],
    [1, 0, 2],
    [0, 1, 2],
  ];
  for (let trial = 0; trial < trials; trial += 1) {
    const order = perms[trial % perms.length];
    for (const idx of order) {
      const r = runners[idx];
      const start = performance.now();
      for (let i = 0; i < iterations; i += 1) {
        r.fn();
      }
      const elapsed = performance.now() - start;
      samples[idx].push((elapsed / (iterations * opsPerIteration)) * 1000);
    }
  }

  const stats = samples.map(arr => {
    const sorted = [...arr].sort((a, b) => a - b);
    return {
      max: sorted.at(-1) as number,
      median: sorted[Math.floor(sorted.length / 2)],
      min: sorted[0],
    };
  });

  const speedup = stats[0].median / stats[2].median;
  const speedupVsPrecompile = stats[1].median / stats[2].median;
  console.log(`\n${meta.id}: ${meta.name}`);
  console.log("-".repeat(94));
  console.log(
    `${runners[0].label.padEnd(36)} ${stats[0].median.toFixed(2).padStart(8)} us/op    1.00x  [${stats[0].min.toFixed(2)}..${stats[0].max.toFixed(2)}]`,
  );
  console.log(
    `${runners[1].label.padEnd(36)} ${stats[1].median.toFixed(2).padStart(8)} us/op  ${(stats[0].median / stats[1].median).toFixed(1).padStart(6)}x  [${stats[1].min.toFixed(2)}..${stats[1].max.toFixed(2)}]`,
  );
  console.log(
    `${runners[2].label.padEnd(36)} ${stats[2].median.toFixed(2).padStart(8)} us/op  ${speedup.toFixed(1).padStart(6)}x vs def | ${speedupVsPrecompile.toFixed(1).padStart(5)}x vs pre  [${stats[2].min.toFixed(2)}..${stats[2].max.toFixed(2)}]`,
  );

  return {
    fastMaxUs: Number(stats[2].max.toFixed(2)),
    fastMinUs: Number(stats[2].min.toFixed(2)),
    fastUs: Number(stats[2].median.toFixed(2)),
    id: meta.id,
    name: meta.name,
    nextIntlMaxUs: Number(stats[0].max.toFixed(2)),
    nextIntlMinUs: Number(stats[0].min.toFixed(2)),
    nextIntlPrecompileMaxUs: Number(stats[1].max.toFixed(2)),
    nextIntlPrecompileMinUs: Number(stats[1].min.toFixed(2)),
    nextIntlPrecompileUs: Number(stats[1].median.toFixed(2)),
    nextIntlUs: Number(stats[0].median.toFixed(2)),
    shortLabel: meta.shortLabel,
    speedup: Number(speedup.toFixed(1)),
    speedupVsPrecompile: Number(speedupVsPrecompile.toFixed(1)),
    subtitle: meta.subtitle,
  };
}

console.log(
  `\nBenchmark Suite: ${PAGE_CALLS_PER_LOCALE} calls/page x 4 locales + 10-locale Full ICU | Bun ${Bun.version} | React ${React.version}`,
);

const latencyResults: LatencyBenchmarkResult[] = [];

// W1: Full Page - Warm
{
  const makeWarmRunner = (
    label: string,
    factory: TranslatorFactory,
    dicts: Record<BenchLocale, MessageDictionary>,
  ) => {
    const map = Object.fromEntries(
      BENCH_LOCALES.map(loc => [
        loc,
        factory({ locale: loc, messages: dicts[loc], namespace: "directory" }),
      ]),
    ) as Record<BenchLocale, AnyTranslator>;
    return {
      fn: () => {
        for (const loc of BENCH_LOCALES) runPage(map[loc]);
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved3(
      {
        id: "W1",
        name: `Full Page - Warm (${PAGE_CALLS_PER_LOCALE} keys/locale, median of 7)`,
        shortLabel: "W1  Full Page (Warm)",
        subtitle: `${PAGE_CALLS_PER_LOCALE} calls/locale`,
      },
      [
        makeWarmRunner("next-intl (default)", nextIntlFactory, MESSAGES_BY_LOCALE),
        makeWarmRunner("next-intl (precompile)", nextIntlPrecompileFactory, PRECOMPILED_BY_LOCALE),
        makeWarmRunner("next-fast-i18n", fastI18nFactory, MESSAGES_BY_LOCALE),
      ],
      { iterations: 120, warmup: 120 },
    ),
  );
}

// W2: Full Page - Cold Translator / Warm Dict
{
  const makeColdTranslatorRunner = (
    label: string,
    factory: TranslatorFactory,
    dicts: Record<BenchLocale, MessageDictionary>,
  ) => ({
    fn: () => {
      for (const loc of BENCH_LOCALES) {
        runPage(factory({ locale: loc, messages: dicts[loc], namespace: "directory" }));
      }
    },
    label,
  });
  latencyResults.push(
    runInterleaved3(
      {
        id: "W2",
        name: `Full Page - Cold Translator / Warm Dict (${PAGE_CALLS_PER_LOCALE} keys/locale, median of 7)`,
        shortLabel: "W2  Cold Translator",
        subtitle: "Warm dict, new instance",
      },
      [
        makeColdTranslatorRunner("next-intl (default)", nextIntlFactory, MESSAGES_BY_LOCALE),
        makeColdTranslatorRunner(
          "next-intl (precompile)",
          nextIntlPrecompileFactory,
          PRECOMPILED_BY_LOCALE,
        ),
        makeColdTranslatorRunner("next-fast-i18n", fastI18nFactory, MESSAGES_BY_LOCALE),
      ],
      { iterations: 100, warmup: 30 },
    ),
  );
}

// W3: Full Page - True Cold (fresh JSON + fresh translator)
{
  const makeTrueColdRunner = (
    label: string,
    factory: TranslatorFactory,
    jsonMap: Record<BenchLocale, string>,
  ) => {
    const pool = makeFreshPool(BENCH_LOCALES, jsonMap, 280);
    let cursor = 0;
    return {
      fn: () => {
        const idx = cursor;
        cursor += 1;
        for (const loc of BENCH_LOCALES) {
          runPage(factory({ locale: loc, messages: pool[loc][idx], namespace: "directory" }));
        }
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved3(
      {
        id: "W3",
        name: "Full Page - True Cold (fresh JSON + translator, median of 7)",
        shortLabel: "W3  Full Page (True Cold)",
        subtitle: "Fresh JSON.parse each run",
      },
      [
        makeTrueColdRunner("next-intl (default)", nextIntlFactory, RAW_JSON_BY_LOCALE),
        makeTrueColdRunner(
          "next-intl (precompile)",
          nextIntlPrecompileFactory,
          PRECOMPILED_JSON_BY_LOCALE,
        ),
        makeTrueColdRunner("next-fast-i18n", fastI18nFactory, RAW_JSON_BY_LOCALE),
      ],
      { iterations: 35, warmup: 25 },
    ),
  );
}

// W4: Sparse 5-Key Component - True Cold
{
  const makeSparseRunner = (
    label: string,
    factory: TranslatorFactory,
    jsonMap: Record<BenchLocale, string>,
  ) => {
    const pool = makeFreshPool(BENCH_LOCALES, jsonMap, 380);
    let cursor = 0;
    return {
      fn: () => {
        const idx = cursor;
        cursor += 1;
        for (const loc of BENCH_LOCALES) {
          runSparse(factory({ locale: loc, messages: pool[loc][idx], namespace: "directory" }));
        }
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved3(
      {
        id: "W4",
        name: "Sparse 5-Key Component - True Cold (fresh JSON, median of 7)",
        shortLabel: "W4  Sparse 5-Key (Cold)",
        subtitle: "Small client island",
      },
      [
        makeSparseRunner("next-intl (default)", nextIntlFactory, RAW_JSON_BY_LOCALE),
        makeSparseRunner(
          "next-intl (precompile)",
          nextIntlPrecompileFactory,
          PRECOMPILED_JSON_BY_LOCALE,
        ),
        makeSparseRunner("next-fast-i18n", fastI18nFactory, RAW_JSON_BY_LOCALE),
      ],
      { iterations: 50, warmup: 25 },
    ),
  );
}

// W5: Dynamic Plurals + Rich - Warm
{
  const makeDynamicWarmRunner = (
    label: string,
    factory: TranslatorFactory,
    dicts: Record<BenchLocale, MessageDictionary>,
    skipRaw = false,
  ) => {
    const map = Object.fromEntries(
      BENCH_LOCALES.map(loc => [
        loc,
        Object.fromEntries(
          CROSS_NAMESPACES.map(ns => [
            ns,
            factory({ locale: loc, messages: dicts[loc], namespace: ns }),
          ]),
        ),
      ]),
    ) as Record<BenchLocale, Record<string, AnyTranslator>>;
    return {
      fn: () => {
        for (const loc of BENCH_LOCALES) {
          runCross(ns => map[loc][ns], skipRaw);
        }
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved3(
      {
        id: "W5",
        name: "Dynamic Plurals + Rich - Warm (13 dynamic calls/locale, median of 7)",
        shortLabel: "W5  Plurals + Rich (Warm)",
        subtitle: "13 dynamic calls/locale",
      },
      [
        makeDynamicWarmRunner("next-intl (default)", nextIntlFactory, MESSAGES_BY_LOCALE, true),
        makeDynamicWarmRunner(
          "next-intl (precompile)",
          nextIntlPrecompileFactory,
          PRECOMPILED_BY_LOCALE,
          true,
        ),
        makeDynamicWarmRunner("next-fast-i18n", fastI18nFactory, MESSAGES_BY_LOCALE, true),
      ],
      { iterations: 300, warmup: 60 },
    ),
  );
}

// W6: Dynamic Plurals + Rich - True Cold
{
  const makeDynamicColdRunner = (
    label: string,
    factory: TranslatorFactory,
    jsonMap: Record<BenchLocale, string>,
    skipRaw = false,
  ) => {
    const pool = makeFreshPool(BENCH_LOCALES, jsonMap, 360);
    let cursor = 0;
    return {
      fn: () => {
        const idx = cursor;
        cursor += 1;
        for (const loc of BENCH_LOCALES) {
          const msgs = pool[loc][idx];
          const nsMap: Record<string, AnyTranslator> = Object.create(null);
          runCross(ns => {
            let t = nsMap[ns];
            if (!t) {
              t = factory({ locale: loc, messages: msgs, namespace: ns });
              nsMap[ns] = t;
            }
            return t;
          }, skipRaw);
        }
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved3(
      {
        id: "W6",
        name: "Dynamic Plurals + Rich - True Cold (13 dynamic calls/locale, median of 7)",
        shortLabel: "W6  Plurals + Rich (Cold)",
        subtitle: "Fresh JSON + ICU compile",
      },
      [
        makeDynamicColdRunner("next-intl (default)", nextIntlFactory, RAW_JSON_BY_LOCALE, true),
        makeDynamicColdRunner(
          "next-intl (precompile)",
          nextIntlPrecompileFactory,
          PRECOMPILED_JSON_BY_LOCALE,
          true,
        ),
        makeDynamicColdRunner("next-fast-i18n", fastI18nFactory, RAW_JSON_BY_LOCALE, true),
      ],
      { iterations: 45, warmup: 30 },
    ),
  );
}

// W7: Full ICU Parity (10 Languages) - Warm
{
  const makeIcuWarmRunner = (
    label: string,
    factory: TranslatorFactory,
    dicts: Record<ParityLocale, MessageDictionary>,
  ) => {
    const map = Object.fromEntries(
      PARITY_LOCALES.map(loc => [
        loc,
        factory({ locale: loc, messages: dicts[loc], timeZone: "UTC" }),
      ]),
    ) as Record<ParityLocale, AnyTranslator>;
    return {
      fn: () => {
        for (const loc of PARITY_LOCALES) runFullIcu(map[loc]);
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved3(
      {
        id: "W7",
        name: "Full ICU Parity (10 locales: ar/pl/ru/ja/zh/es/en/de/fr/it) - Warm",
        shortLabel: "W7  Full ICU 10-Loc (Warm)",
        subtitle: "Plurals/select/ord/num/date/rich",
      },
      [
        makeIcuWarmRunner("next-intl (default)", nextIntlFactory, FULL_ICU_MESSAGES),
        makeIcuWarmRunner(
          "next-intl (precompile)",
          nextIntlPrecompileFactory,
          FULL_ICU_PRECOMPILED,
        ),
        makeIcuWarmRunner("next-fast-i18n", fastI18nFactory, FULL_ICU_MESSAGES),
      ],
      { iterations: 60, opsPerIteration: PARITY_LOCALES.length, warmup: 20 },
    ),
  );
}

// W8: Full ICU Parity (10 Languages) - True Cold
{
  const makeIcuColdRunner = (
    label: string,
    factory: TranslatorFactory,
    jsonMap: Record<ParityLocale, string>,
  ) => {
    const pool = makeFreshPool(PARITY_LOCALES, jsonMap, 200);
    let cursor = 0;
    return {
      fn: () => {
        const idx = cursor;
        cursor += 1;
        for (const loc of PARITY_LOCALES) {
          runFullIcu(factory({ locale: loc, messages: pool[loc][idx], timeZone: "UTC" }));
        }
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved3(
      {
        id: "W8",
        name: "Full ICU Parity (10 locales) - True Cold (fresh JSON + compile)",
        shortLabel: "W8  Full ICU 10-Loc (Cold)",
        subtitle: "10 locales fresh JSON",
      },
      [
        makeIcuColdRunner("next-intl (default)", nextIntlFactory, FULL_ICU_RAW_JSON),
        makeIcuColdRunner(
          "next-intl (precompile)",
          nextIntlPrecompileFactory,
          FULL_ICU_PRECOMPILED_JSON,
        ),
        makeIcuColdRunner("next-fast-i18n", fastI18nFactory, FULL_ICU_RAW_JSON),
      ],
      { iterations: 20, opsPerIteration: PARITY_LOCALES.length, warmup: 15 },
    ),
  );
}

// W9: End-to-End React 19 renderToString SSR (Provider + useTranslations + useFormatter + t.rich + plurals)
{
  const ssrDate = new Date("2026-03-15T14:30:00Z");

  function makeSsrPage(
    useT: (ns?: string) => AnyTranslator,
    useFmt: () => { number: (v: number, o?: Intl.NumberFormatOptions) => string },
  ) {
    // biome-ignore lint/correctness/noComponentHookFactories: benchmark factory invoked once at setup
    return function SsrPage() {
      const t = useT();
      const fmt = useFmt();
      return createElement(
        "main",
        null,
        createElement("h1", null, t("items", { count: 5 })),
        createElement("p", null, t("role", { gender: "female" })),
        createElement("p", null, t("rank", { n: 21 })),
        createElement("p", null, t("price", { amount: 1234.5 })),
        createElement("p", null, t("updated", { d: ssrDate })),
        createElement("p", null, fmt.number(42_500)),
        createElement(
          "p",
          null,
          t.rich("nestedRich", {
            bold: (c: unknown) => createElement("strong", null, c as React.ReactNode),
            label: "docs",
            link: (c: unknown) => createElement("a", { href: "/docs" }, c as React.ReactNode),
          }) as React.ReactNode,
        ),
      );
    };
  }

  const DefaultPage = makeSsrPage(
    useNextIntlTranslations as unknown as (ns?: string) => AnyTranslator,
    useNextIntlFormatter as unknown as () => {
      number: (v: number, o?: Intl.NumberFormatOptions) => string;
    },
  );
  const PrecompilePage = makeSsrPage(
    nextIntlPrecompileMod.useTranslations,
    nextIntlPrecompileMod.useFormatter,
  );
  const FastPage = makeSsrPage(
    useFastTranslations as unknown as (ns?: string) => AnyTranslator,
    useFastFormatter,
  );

  const renderProvider = (
    Provider: unknown,
    props: Record<string, unknown>,
    Child: React.ComponentType,
  ) =>
    renderToString(
      createElement(
        Provider as React.ComponentType<Record<string, unknown>>,
        props,
        createElement(Child),
      ),
    );

  // Verify exact HTML parity across all 10 locales before timing W9
  for (const loc of PARITY_LOCALES) {
    const htmlDef = renderProvider(
      NextIntlClientProvider,
      { locale: loc, messages: FULL_ICU_MESSAGES[loc], timeZone: "UTC" },
      DefaultPage,
    );
    const htmlPre = renderProvider(
      nextIntlPrecompileMod.IntlProvider,
      { locale: loc, messages: FULL_ICU_PRECOMPILED[loc], timeZone: "UTC" },
      PrecompilePage,
    );
    const htmlFast = renderProvider(
      I18nProvider,
      { locale: loc, messages: FULL_ICU_MESSAGES[loc], timeZone: "UTC" },
      FastPage,
    );
    assertEqual(`W9 SSR HTML (${loc}) vs default`, htmlFast, htmlDef);
    assertEqual(`W9 SSR HTML (${loc}) vs precompile`, htmlFast, htmlPre);
  }

  latencyResults.push(
    runInterleaved3(
      {
        id: "W9",
        name: "React 19 renderToString SSR Page (10 locales, full ICU + rich + formatter)",
        shortLabel: "W9  React 19 SSR (10-Loc)",
        subtitle: "End-to-end HTML renderToString",
      },
      [
        {
          fn: () => {
            for (const loc of PARITY_LOCALES) {
              renderProvider(
                NextIntlClientProvider,
                { locale: loc, messages: FULL_ICU_MESSAGES[loc], timeZone: "UTC" },
                DefaultPage,
              );
            }
          },
          label: "next-intl (default)",
        },
        {
          fn: () => {
            for (const loc of PARITY_LOCALES) {
              renderProvider(
                nextIntlPrecompileMod.IntlProvider,
                { locale: loc, messages: FULL_ICU_PRECOMPILED[loc], timeZone: "UTC" },
                PrecompilePage,
              );
            }
          },
          label: "next-intl (precompile)",
        },
        {
          fn: () => {
            for (const loc of PARITY_LOCALES) {
              renderProvider(
                I18nProvider,
                { locale: loc, messages: FULL_ICU_MESSAGES[loc], timeZone: "UTC" },
                FastPage,
              );
            }
          },
          label: "next-fast-i18n",
        },
      ],
      { iterations: 25, opsPerIteration: PARITY_LOCALES.length, warmup: 15 },
    ),
  );
}

// ── Step 3: Client JS Bundle & RSC Payload Delta (Gzip + Brotli) ─────────────
interface SizeRow {
  brBytes: number;
  gzBytes: number;
  id: string;
  label: string;
  rawBytes: number;
  reductionPct: number;
}

async function measureClientBundle(
  id: string,
  label: string,
  code: string,
  precompileAlias = false,
): Promise<Omit<SizeRow, "reductionPct">> {
  const tmp = path.join(ROOT, ".tmp-bench-bundle.ts");
  fs.writeFileSync(tmp, code);
  try {
    const res = await Bun.build({
      entrypoints: [tmp],
      external: ["react", "react-dom", "next", "next/link", "next/navigation"],
      minify: true,
      plugins: precompileAlias
        ? [
            {
              name: "alias-format-only",
              setup(build) {
                build.onResolve({ filter: /^use-intl\/format-message$/u }, () => ({
                  path: FORMAT_ONLY_PATH,
                }));
              },
            },
          ]
        : undefined,
      target: "browser",
    });
    if (!res.success) {
      throw new Error(`Bun.build failed for ${label}: ${res.logs.join("\n")}`);
    }
    const out = await res.outputs[0].text();
    const buf = Buffer.from(out);
    return {
      brBytes: brotliCompressSync(buf).byteLength,
      gzBytes: gzipSync(buf).byteLength,
      id,
      label,
      rawBytes: buf.byteLength,
    };
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function measureJsonSlice(id: string, label: string, obj: unknown): Omit<SizeRow, "reductionPct"> {
  const buf = Buffer.from(JSON.stringify(obj));
  return {
    brBytes: brotliCompressSync(buf).byteLength,
    gzBytes: gzipSync(buf).byteLength,
    id,
    label,
    rawBytes: buf.byteLength,
  };
}

const rawBundles = [
  await measureClientBundle(
    "next-intl-full",
    "next-intl default (provider + hooks + fmt + nav)",
    `export { NextIntlClientProvider, useTranslations, useLocale, useFormatter, hasLocale } from "next-intl";
export { createNavigation } from "next-intl/navigation";
export { defineRouting } from "next-intl/routing";`,
  ),
  await measureClientBundle(
    "next-intl-precompile-full",
    "next-intl precompile (provider + hooks + fmt + nav)",
    `export { NextIntlClientProvider, useTranslations, useLocale, useFormatter, hasLocale } from "next-intl";
export { createNavigation } from "next-intl/navigation";
export { defineRouting } from "next-intl/routing";`,
    true,
  ),
  await measureClientBundle(
    "next-intl-precompile-core",
    "next-intl precompile (provider + hooks, no nav)",
    `export { NextIntlClientProvider, useTranslations, useLocale } from "next-intl";`,
    true,
  ),
  await measureClientBundle(
    "fast-i18n-client",
    "fast-i18n/client (full ICU + fmt + nav)",
    `export { I18nProvider, I18nMessages, useTranslations, useLocale, useFormatter, createNavigation, Link, useRouter, usePathname } from "./dist/client.js";`,
  ),
  await measureClientBundle(
    "fast-i18n-client-core",
    "fast-i18n/client (full ICU, provider + hooks)",
    `export { I18nProvider, useTranslations, useLocale } from "./dist/client.js";`,
  ),
  await measureClientBundle(
    "fast-i18n-lite-client",
    "fast-i18n/lite/client (lite + fmt + nav)",
    `export { I18nProvider, I18nMessages, useTranslations, useLocale, useFormatter, createNavigation, Link, useRouter, usePathname } from "./dist/lite-client.js";`,
  ),
  await measureClientBundle(
    "fast-i18n-lite-core",
    "fast-i18n/lite/client (lite, provider + hooks)",
    `export { I18nProvider, useTranslations, useLocale } from "./dist/lite-client.js";`,
  ),
];

const baseJsGz = rawBundles[0].gzBytes;
const bundleResults: SizeRow[] = rawBundles.map(row => ({
  ...row,
  reductionPct: Number(((1 - row.gzBytes / baseJsGz) * 100).toFixed(1)),
}));

console.log("\nClient JS Bundle Delta (Bun.build --minify + gzip / brotli)");
console.log("-".repeat(94));
for (const b of bundleResults) {
  console.log(
    `${b.label.padEnd(46)} ${(b.rawBytes / 1024).toFixed(2).padStart(6)} KB raw  ${(b.gzBytes / 1024).toFixed(2).padStart(5)} KB gz  ${(b.brBytes / 1024).toFixed(2).padStart(5)} KB br  (-${b.reductionPct.toFixed(1)}% gz)`,
  );
}

const rawPayloads = [
  measureJsonSlice("next-intl-en", "Full dictionary (en, raw JSON)", MESSAGES_BY_LOCALE.en),
  measureJsonSlice(
    "next-intl-en-precompile",
    "Full dictionary (en, icu-minify precompiled)",
    PRECOMPILED_BY_LOCALE.en,
  ),
  measureJsonSlice(
    "fast-i18n-island",
    "Scoped island (pickMessages / manual slice)",
    pickMessages(MESSAGES_BY_LOCALE.en, [
      "directory.filters",
      "directory.sort",
      "directory.table",
      "directory.resultsCount",
      "directory.noMatches",
      "locale",
    ]),
  ),
  measureJsonSlice(
    "fast-i18n-shell",
    "Scoped public shell (pickMessages / manual slice)",
    pickMessages(MESSAGES_BY_LOCALE.en, ["nav", "locale", "search", "common"]),
  ),
];

const basePayloadRaw = rawPayloads[0].rawBytes;
const payloadResults: SizeRow[] = rawPayloads.map(row => ({
  ...row,
  reductionPct: Number(((1 - row.rawBytes / basePayloadRaw) * 100).toFixed(1)),
}));

console.log("\nRSC Flight Payload Delta (serialized messages prop)");
console.log("-".repeat(94));
for (const p of payloadResults) {
  const note =
    p.id === "next-intl-en"
      ? "(ref)"
      : `${p.reductionPct >= 0 ? "-" : "+"}${Math.abs(p.reductionPct).toFixed(1)}%`;
  console.log(
    `${p.label.padEnd(50)} ${(p.rawBytes / 1024).toFixed(2).padStart(6)} KB raw  ${(p.gzBytes / 1024).toFixed(2).padStart(5)} KB gz  ${(p.brBytes / 1024).toFixed(2).padStart(5)} KB br  ${note}`,
  );
}

const output = {
  environment: {
    arch: process.arch,
    bunVersion: Bun.version,
    nextIntlVersion: (
      JSON.parse(
        fs.readFileSync(path.join(ROOT, "node_modules/next-intl/package.json"), "utf8"),
      ) as { version: string }
    ).version,
    pageCallsPerLocale: PAGE_CALLS_PER_LOCALE,
    parityLocales: PARITY_LOCALES.length,
    platform: process.platform,
    reactVersion: React.version,
    timestamp: new Date().toISOString(),
  },
  bundles: bundleResults,
  latency: latencyResults,
  payloads: payloadResults,
};

fs.writeFileSync(
  path.join(ROOT, "benchmarks/results.json"),
  `${JSON.stringify(output, null, 2)}\n`,
);
console.log("\nSaved benchmarks/results.json");
