#!/usr/bin/env bun
/**
 * Reproducible benchmark suite: next-intl vs next-fast-i18n.
 * Run: bun run bench
 */
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { createTranslator as createNextIntlTranslator } from "next-intl";
import React, { createElement } from "react";
import { renderToString } from "react-dom/server";
import type { MessageDictionary, Translator } from "../src/index.js";
import {
  createTranslator as createFastTranslator,
  formatDateMedium,
  pickMessages,
} from "../src/index.js";
import { createLocaleProxy } from "../src/proxy.js";
import { keyRichElement } from "../src/server.js";
import type { BenchLocale } from "./fixtures.js";
import {
  BENCH_LOCALES,
  buildBenchmarkMessages,
  CROSS_NAMESPACES,
  CROSS_SITE_CALLS,
  DIRECTORY_DYNAMIC_CALLS,
} from "./fixtures.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const RICH_TAG_REGEX = /<[a-zA-Z][\w-]*>/u;
const VAR_EXTRACT_REGEX = /\{(?<name>\w+)(?:,\s*plural,)?/gu;
const TAG_EXTRACT_REGEX = /<(?<tag>[a-zA-Z][\w-]*)>/gu;

const MESSAGES_BY_LOCALE = Object.fromEntries(
  BENCH_LOCALES.map(locale => [locale, buildBenchmarkMessages(locale)]),
) as Record<BenchLocale, MessageDictionary>;

const RAW_JSON_BY_LOCALE = Object.fromEntries(
  BENCH_LOCALES.map(locale => [locale, JSON.stringify(MESSAGES_BY_LOCALE[locale])]),
) as Record<BenchLocale, string>;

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

// Verify React 19 t.rich zero key warnings + CLDR 48 dates + proxy rules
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
  `Parity verification PASS: ${verifiedChecks} dictionary checks across 4 locales, 48 CLDR dates, React 19 rich keys`,
);

// ── Step 2: Order-Bias-Free Interleaved Benchmarks (median of 7 trials) ──────
type AnyTranslator = {
  (key: string, values?: Record<string, unknown>): string;
  raw: (key: string) => unknown;
  rich: (key: string, values?: Record<string, unknown>) => unknown;
};

type TranslatorFactory = (opts: {
  locale: string;
  messages: MessageDictionary;
  namespace?: string;
}) => AnyTranslator;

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

function runCross(getNs: (ns: string) => AnyTranslator): number {
  let acc = 0;
  for (const item of CROSS_SITE_CALLS) {
    const t = getNs(item.ns);
    if (item.type === "rich") {
      const o = t.rich(item.key, item.values);
      acc += Array.isArray(o) ? o.join("").length : String(o).length;
    } else if (item.type === "raw") {
      acc += String(t.raw(item.key)).length;
    } else {
      acc += t(item.key, item.values).length;
    }
  }
  return acc;
}

function makeFreshPool(count: number): Record<BenchLocale, MessageDictionary[]> {
  return Object.fromEntries(
    BENCH_LOCALES.map(loc => [
      loc,
      Array.from({ length: count }, () => JSON.parse(RAW_JSON_BY_LOCALE[loc]) as MessageDictionary),
    ]),
  ) as Record<BenchLocale, MessageDictionary[]>;
}

interface LatencyBenchmarkResult {
  fastMaxUs: number;
  fastMinUs: number;
  fastUs: number;
  id: string;
  name: string;
  nextIntlMaxUs: number;
  nextIntlMinUs: number;
  nextIntlUs: number;
  shortLabel: string;
  speedup: number;
  subtitle: string;
}

function runInterleaved(
  meta: { id: string; name: string; shortLabel: string; subtitle: string },
  runners: readonly [{ fn: () => void; label: string }, { fn: () => void; label: string }],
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

  const samples: [number[], number[]] = [[], []];
  for (let trial = 0; trial < trials; trial += 1) {
    const order = trial % 2 === 0 ? ([0, 1] as const) : ([1, 0] as const);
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

  const speedup = stats[0].median / stats[1].median;
  console.log(`\n${meta.id}: ${meta.name}`);
  console.log("-".repeat(82));
  console.log(
    `${runners[0].label.padEnd(36)} ${stats[0].median.toFixed(2).padStart(8)} us/op    1.00x  [${stats[0].min.toFixed(2)}..${stats[0].max.toFixed(2)}]`,
  );
  console.log(
    `${runners[1].label.padEnd(36)} ${stats[1].median.toFixed(2).padStart(8)} us/op  ${speedup.toFixed(1).padStart(6)}x  [${stats[1].min.toFixed(2)}..${stats[1].max.toFixed(2)}]`,
  );

  return {
    fastMaxUs: Number(stats[1].max.toFixed(2)),
    fastMinUs: Number(stats[1].min.toFixed(2)),
    fastUs: Number(stats[1].median.toFixed(2)),
    id: meta.id,
    name: meta.name,
    nextIntlMaxUs: Number(stats[0].max.toFixed(2)),
    nextIntlMinUs: Number(stats[0].min.toFixed(2)),
    nextIntlUs: Number(stats[0].median.toFixed(2)),
    shortLabel: meta.shortLabel,
    speedup: Number(speedup.toFixed(1)),
    subtitle: meta.subtitle,
  };
}

const nextIntlFactory: TranslatorFactory = opts =>
  createNextIntlTranslator(opts as never) as unknown as AnyTranslator;
const fastI18nFactory: TranslatorFactory = opts =>
  createFastTranslator(opts) as unknown as AnyTranslator;

console.log(
  `\nBenchmark Suite: ${PAGE_CALLS_PER_LOCALE} calls/page x 4 locales | Bun ${Bun.version} | React ${React.version}`,
);

const latencyResults: LatencyBenchmarkResult[] = [];

// W1: Full Page - Warm
{
  const factories: readonly [string, TranslatorFactory] = ["next-intl", nextIntlFactory];
  const fastPair: readonly [string, TranslatorFactory] = ["fast-i18n", fastI18nFactory];
  const makeWarmRunner = ([label, factory]: readonly [string, TranslatorFactory]) => {
    const map = Object.fromEntries(
      BENCH_LOCALES.map(loc => [
        loc,
        factory({ locale: loc, messages: MESSAGES_BY_LOCALE[loc], namespace: "directory" }),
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
    runInterleaved(
      {
        id: "W1",
        name: `Full Page - Warm (${PAGE_CALLS_PER_LOCALE} keys/locale, median of 7)`,
        shortLabel: "W1  Full Page (Warm)",
        subtitle: `${PAGE_CALLS_PER_LOCALE} calls/locale`,
      },
      [makeWarmRunner(factories), makeWarmRunner(fastPair)],
      { iterations: 120, warmup: 40 },
    ),
  );
}

// W2: Full Page - Cold Translator / Warm Dict
{
  const makeColdTranslatorRunner = (label: string, factory: TranslatorFactory) => ({
    fn: () => {
      for (const loc of BENCH_LOCALES) {
        runPage(
          factory({ locale: loc, messages: MESSAGES_BY_LOCALE[loc], namespace: "directory" }),
        );
      }
    },
    label,
  });
  latencyResults.push(
    runInterleaved(
      {
        id: "W2",
        name: `Full Page - Cold Translator / Warm Dict (${PAGE_CALLS_PER_LOCALE} keys/locale, median of 7)`,
        shortLabel: "W2  Cold Translator",
        subtitle: "Warm dict, new instance",
      },
      [
        makeColdTranslatorRunner("next-intl", nextIntlFactory),
        makeColdTranslatorRunner("fast-i18n", fastI18nFactory),
      ],
      { iterations: 100, warmup: 30 },
    ),
  );
}

// W3: Full Page - True Cold (fresh JSON + fresh translator)
{
  const makeTrueColdRunner = (label: string, factory: TranslatorFactory) => {
    const pool = makeFreshPool(280);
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
    runInterleaved(
      {
        id: "W3",
        name: "Full Page - True Cold (fresh JSON + translator, median of 7)",
        shortLabel: "W3  Full Page (True Cold)",
        subtitle: "Fresh JSON.parse each run",
      },
      [
        makeTrueColdRunner("next-intl", nextIntlFactory),
        makeTrueColdRunner("fast-i18n", fastI18nFactory),
      ],
      { iterations: 35, warmup: 25 },
    ),
  );
}

// W4: Sparse 5-Key Component - True Cold
{
  const makeSparseRunner = (label: string, factory: TranslatorFactory) => {
    const pool = makeFreshPool(380);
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
    runInterleaved(
      {
        id: "W4",
        name: "Sparse 5-Key Component - True Cold (fresh JSON, median of 7)",
        shortLabel: "W4  Sparse 5-Key (Cold)",
        subtitle: "Small client island",
      },
      [
        makeSparseRunner("next-intl", nextIntlFactory),
        makeSparseRunner("fast-i18n", fastI18nFactory),
      ],
      { iterations: 50, warmup: 25 },
    ),
  );
}

// W5: Dynamic Plurals + Rich + Raw - Warm
{
  const makeDynamicWarmRunner = (label: string, factory: TranslatorFactory) => {
    const map = Object.fromEntries(
      BENCH_LOCALES.map(loc => [
        loc,
        Object.fromEntries(
          CROSS_NAMESPACES.map(ns => [
            ns,
            factory({ locale: loc, messages: MESSAGES_BY_LOCALE[loc], namespace: ns }),
          ]),
        ),
      ]),
    ) as Record<BenchLocale, Record<string, AnyTranslator>>;
    return {
      fn: () => {
        for (const loc of BENCH_LOCALES) {
          runCross(ns => map[loc][ns]);
        }
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved(
      {
        id: "W5",
        name: "Dynamic Plurals + Rich + Raw - Warm (14 calls/locale, median of 7)",
        shortLabel: "W5  Plurals + Rich (Warm)",
        subtitle: "14 dynamic calls/locale",
      },
      [
        makeDynamicWarmRunner("next-intl", nextIntlFactory),
        makeDynamicWarmRunner("fast-i18n", fastI18nFactory),
      ],
      { iterations: 300, warmup: 60 },
    ),
  );
}

// W6: Dynamic Plurals + Rich + Raw - True Cold
{
  const makeDynamicColdRunner = (label: string, factory: TranslatorFactory) => {
    const pool = makeFreshPool(360);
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
          });
        }
      },
      label,
    };
  };
  latencyResults.push(
    runInterleaved(
      {
        id: "W6",
        name: "Dynamic Plurals + Rich + Raw - True Cold (14 calls/locale, median of 7)",
        shortLabel: "W6  Plurals + Rich (Cold)",
        subtitle: "Fresh JSON + ICU compile",
      },
      [
        makeDynamicColdRunner("next-intl", nextIntlFactory),
        makeDynamicColdRunner("fast-i18n", fastI18nFactory),
      ],
      { iterations: 45, warmup: 30 },
    ),
  );
}

// ── Step 3: Client JS Bundle & RSC Payload Delta ─────────────────────────────
interface SizeRow {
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
): Promise<Omit<SizeRow, "reductionPct">> {
  const tmp = path.join(ROOT, ".tmp-bench-bundle.ts");
  fs.writeFileSync(tmp, code);
  try {
    const res = await Bun.build({
      entrypoints: [tmp],
      external: ["react", "react-dom", "next", "next/link", "next/navigation"],
      minify: true,
      target: "browser",
    });
    if (!res.success) {
      throw new Error(`Bun.build failed for ${label}: ${res.logs.join("\n")}`);
    }
    const out = await res.outputs[0].text();
    const rawBytes = Buffer.byteLength(out, "utf8");
    const gzBytes = gzipSync(Buffer.from(out)).byteLength;
    return { gzBytes, id, label, rawBytes };
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function measureJsonSlice(id: string, label: string, obj: unknown): Omit<SizeRow, "reductionPct"> {
  const min = JSON.stringify(obj);
  const rawBytes = Buffer.byteLength(min, "utf8");
  const gzBytes = gzipSync(Buffer.from(min)).byteLength;
  return { gzBytes, id, label, rawBytes };
}

const rawBundles = [
  await measureClientBundle(
    "next-intl-full",
    "next-intl (provider + hooks + nav)",
    `export { NextIntlClientProvider, useTranslations, useLocale, hasLocale } from "next-intl";
export { createNavigation } from "next-intl/navigation";
export { defineRouting } from "next-intl/routing";`,
  ),
  await measureClientBundle(
    "next-intl-core",
    "next-intl core (no navigation)",
    `export { NextIntlClientProvider, useTranslations, useLocale } from "next-intl";`,
  ),
  await measureClientBundle(
    "fast-i18n-client",
    "fast-i18n/client (provider + hooks + nav)",
    `export { I18nProvider, I18nMessages, useTranslations, useLocale, useFormatter, createNavigation, Link, useRouter, usePathname } from "./dist/client.js";`,
  ),
  await measureClientBundle(
    "fast-i18n-core",
    "fast-i18n (core only)",
    `export { createTranslator, hasLocale, pickMessages, mergeMessages, formatInteger, formatDateMedium, formatDateLong } from "./dist/index.js";`,
  ),
];

const baseJsRaw = rawBundles[0].rawBytes;
const bundleResults: SizeRow[] = rawBundles.map(row => ({
  ...row,
  reductionPct: Number(((1 - row.rawBytes / baseJsRaw) * 100).toFixed(1)),
}));

console.log("\nClient JS Bundle Delta (Bun.build --minify + gzip)");
console.log("-".repeat(82));
for (const b of bundleResults) {
  console.log(
    `${b.label.padEnd(44)} ${(b.rawBytes / 1024).toFixed(2).padStart(6)} KB raw  ${(b.gzBytes / 1024).toFixed(2).padStart(5)} KB gz  (-${b.reductionPct.toFixed(1)}%)`,
  );
}

const rawPayloads = [
  measureJsonSlice(
    "next-intl-en",
    "Full dictionary (en, all 15 namespaces)",
    MESSAGES_BY_LOCALE.en,
  ),
  measureJsonSlice(
    "next-intl-fr",
    "Full dictionary (fr, all 15 namespaces)",
    MESSAGES_BY_LOCALE.fr,
  ),
  measureJsonSlice(
    "fast-i18n-island",
    "fast-i18n pickMessages() (interactive island)",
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
    "fast-i18n pickMessages() (public shell)",
    pickMessages(MESSAGES_BY_LOCALE.en, ["nav", "locale", "search", "common"]),
  ),
];

const basePayloadRaw = rawPayloads[0].rawBytes;
const payloadResults: SizeRow[] = rawPayloads.map(row => ({
  ...row,
  reductionPct: Number(((1 - row.rawBytes / basePayloadRaw) * 100).toFixed(1)),
}));

console.log("\nRSC Flight Payload Delta (serialized messages prop)");
console.log("-".repeat(82));
for (const p of payloadResults) {
  const note =
    p.id === "next-intl-en"
      ? "(ref)"
      : `${p.reductionPct >= 0 ? "-" : "+"}${Math.abs(p.reductionPct).toFixed(1)}%`;
  console.log(
    `${p.label.padEnd(48)} ${(p.rawBytes / 1024).toFixed(2).padStart(6)} KB raw  ${(p.gzBytes / 1024).toFixed(2).padStart(5)} KB gz  ${note}`,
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
