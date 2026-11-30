#!/usr/bin/env bun
/**
 * Generates 3-way SVG benchmark charts from benchmarks/results.json.
 * Supports GitHub light and dark mode via prefers-color-scheme.
 */
import fs from "node:fs";
import path from "node:path";

interface LatencyRow {
  fastUs: number;
  id: string;
  name: string;
  nextIntlPrecompileUs: number;
  nextIntlUs: number;
  shortLabel: string;
  speedup: number;
  speedupVsPrecompile: number;
  subtitle: string;
}

interface SizeRow {
  brBytes: number;
  gzBytes: number;
  id: string;
  label: string;
  rawBytes: number;
  reductionPct: number;
}

interface BenchResults {
  bundles: SizeRow[];
  environment: {
    arch: string;
    bunVersion: string;
    nextIntlVersion: string;
    pageCallsPerLocale: number;
    parityLocales: number;
    platform: string;
    reactVersion: string;
  };
  latency: LatencyRow[];
  payloads: SizeRow[];
}

const ROOT = path.resolve(import.meta.dirname, "..");
const results = JSON.parse(
  fs.readFileSync(path.join(ROOT, "benchmarks/results.json"), "utf8"),
) as BenchResults;

fs.mkdirSync(path.join(ROOT, "assets"), { recursive: true });

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fmtUs(us: number): string {
  return us >= 100
    ? `${Math.round(us).toLocaleString("en-US")} \u00b5s`
    : `${us.toFixed(1)} \u00b5s`;
}

function fmtKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const SHARED_STYLE = `
  <style>
    :root {
      --bg: #ffffff;
      --surface: #f8fafc;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #475569;
      --subtle: #64748b;
      --track: #e9eff5;
      --bar-ref: #94a3b8;
      --bar-pre: #6366f1;
      --bar-fast: #0284c7;
      --badge-bg: #e0f2fe;
      --badge-text: #0369a1;
      --badge-green-bg: #dcfce7;
      --badge-green-text: #15803d;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0d1117;
        --surface: #161b22;
        --border: #30363d;
        --text: #f0f6fc;
        --muted: #9ca3af;
        --subtle: #8b949e;
        --track: #1f2937;
        --bar-ref: #64748b;
        --bar-pre: #818cf8;
        --bar-fast: #38bdf8;
        --badge-bg: #0c4a6e;
        --badge-text: #bae6fd;
        --badge-green-bg: #14532d;
        --badge-green-text: #86efac;
      }
    }
    text {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
  </style>`;

// ── Chart 1: 3-Way Latency Comparison (W1-W9) ────────────────────────────────
function buildLatencySvg(): string {
  const width = 940;
  const headerH = 104;
  const rowH = 84;
  const footerH = 44;
  const height = headerH + results.latency.length * rowH + footerH;

  const labelX = 28;
  const chartX = 248;
  const chartW = 390;
  const valueX = chartX + chartW + 14;
  const badgeW = 148;
  const badgeX = width - 28 - badgeW;

  const rowsSvg = results.latency
    .map((row, idx) => {
      const y = headerH + idx * rowH;
      const maxVal = Math.max(row.nextIntlUs, row.nextIntlPrecompileUs, row.fastUs, 1);
      const refW = Math.max(8, Math.round((row.nextIntlUs / maxVal) * chartW));
      const preW = Math.max(8, Math.round((row.nextIntlPrecompileUs / maxVal) * chartW));
      const fastW = Math.max(6, Math.round((row.fastUs / maxVal) * chartW));
      const divider =
        idx > 0
          ? `<line x1="28" y1="${y}" x2="${width - 28}" y2="${y}" stroke="var(--border)" stroke-width="1" />`
          : "";

      return `
  ${divider}
  <g transform="translate(0, ${y})">
    <text x="${labelX}" y="34" fill="var(--text)" font-size="13.5" font-weight="600">${esc(row.shortLabel)}</text>
    <text x="${labelX}" y="53" fill="var(--subtle)" font-size="11.5">${esc(row.subtitle)}</text>

    <!-- next-intl default bar -->
    <rect x="${chartX}" y="12" width="${chartW}" height="15" rx="3" fill="var(--track)" />
    <rect x="${chartX}" y="12" width="${refW}" height="15" rx="3" fill="var(--bar-ref)" />
    <text x="${valueX}" y="23.5" fill="var(--muted)" font-size="11.5" class="mono">${esc(fmtUs(row.nextIntlUs))}</text>

    <!-- next-intl precompile bar -->
    <rect x="${chartX}" y="33" width="${chartW}" height="15" rx="3" fill="var(--track)" />
    <rect x="${chartX}" y="33" width="${preW}" height="15" rx="3" fill="var(--bar-pre)" />
    <text x="${valueX}" y="44.5" fill="var(--muted)" font-size="11.5" class="mono">${esc(fmtUs(row.nextIntlPrecompileUs))}</text>

    <!-- fast-i18n bar -->
    <rect x="${chartX}" y="54" width="${chartW}" height="15" rx="3" fill="var(--track)" />
    <rect x="${chartX}" y="54" width="${fastW}" height="15" rx="3" fill="var(--bar-fast)" />
    <text x="${valueX}" y="65.5" fill="var(--text)" font-size="11.5" font-weight="700" class="mono">${esc(fmtUs(row.fastUs))}</text>

    <!-- Speedup pill -->
    <rect x="${badgeX}" y="24" width="${badgeW}" height="34" rx="17" fill="var(--badge-bg)" />
    <text x="${badgeX + badgeW / 2}" y="40" text-anchor="middle" fill="var(--badge-text)" font-size="11.5" font-weight="700" class="mono">${row.speedupVsPrecompile.toFixed(1)}x vs precompile</text>
    <text x="${badgeX + badgeW / 2}" y="52.5" text-anchor="middle" fill="var(--subtle)" font-size="10" class="mono">(${row.speedup.toFixed(1)}x vs default)</text>
  </g>`;
    })
    .join("\n");

  const env = results.environment;
  const footerText = `Median of 7 interleaved trials (lower is better) | ${env.pageCallsPerLocale} calls/page + ${env.parityLocales}-locale Full ICU & React 19 SSR | Bun ${env.bunVersion} | next-intl ${env.nextIntlVersion}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="next-fast-i18n vs next-intl default and precompile translation latency benchmark">
${SHARED_STYLE}
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="var(--bg)" stroke="var(--border)" />

  <!-- Header -->
  <text x="28" y="38" fill="var(--text)" font-size="19" font-weight="700">Translation Latency: next-fast-i18n vs next-intl (default &amp; precompiled)</text>
  <text x="28" y="60" fill="var(--muted)" font-size="13">Median microseconds per locale across 9 workloads including 10-language full ICU &amp; React 19 SSR</text>

  <!-- Legend -->
  <g transform="translate(28, 78)">
    <rect x="0" y="0" width="12" height="12" rx="3" fill="var(--bar-fast)" />
    <text x="18" y="10.5" fill="var(--text)" font-size="12" font-weight="600">next-fast-i18n (zero plugin)</text>
    <rect x="200" y="0" width="12" height="12" rx="3" fill="var(--bar-pre)" />
    <text x="218" y="10.5" fill="var(--muted)" font-size="12">next-intl ${esc(env.nextIntlVersion)} (precompile)</text>
    <rect x="415" y="0" width="12" height="12" rx="3" fill="var(--bar-ref)" />
    <text x="433" y="10.5" fill="var(--muted)" font-size="12">next-intl ${esc(env.nextIntlVersion)} (default)</text>
  </g>

  ${rowsSvg}

  <line x1="28" y1="${height - footerH}" x2="${width - 28}" y2="${height - footerH}" stroke="var(--border)" stroke-width="1" />
  <text x="28" y="${height - 17}" fill="var(--subtle)" font-size="11">${esc(footerText)}</text>
</svg>
`;
}

// ── Chart 2: Bundle Size & RSC Payload Comparison ────────────────────────────
const SHORT_LABELS: Record<string, string> = {
  "fast-i18n-client": "fast-i18n/client (full ICU + fmt + nav)",
  "fast-i18n-client-core": "fast-i18n/client (full ICU, hooks)",
  "fast-i18n-island": "Scoped island (pickMessages / slice)",
  "fast-i18n-lite-client": "fast-i18n/lite/client (lite + fmt + nav)",
  "fast-i18n-lite-core": "fast-i18n/lite/client (lite, hooks)",
  "fast-i18n-shell": "Scoped shell (pickMessages / slice)",
  "next-intl-en": "Full dictionary (en, raw JSON)",
  "next-intl-en-precompile": "Full dictionary (en, precompiled)",
  "next-intl-full": "next-intl default (full + fmt + nav)",
  "next-intl-precompile-core": "next-intl precompile (hooks)",
  "next-intl-precompile-full": "next-intl precompile (full + fmt + nav)",
};

function buildPayloadSvg(): string {
  const width = 940;
  const maxRows = Math.max(results.bundles.length, results.payloads.length);
  const panelY = 78;
  const panelH = 68 + maxRows * 60;
  const height = panelY + panelH + 46;
  const panelW = 434;
  const leftX = 24;
  const rightX = 482;

  const bundleMax = Math.max(...results.bundles.map(b => b.gzBytes), 1);
  const payloadMax = Math.max(...results.payloads.map(p => p.rawBytes), 1);

  const renderPanelBars = (
    items: SizeRow[],
    maxVal: number,
    useGz: boolean,
    panelX: number,
    isFastFn: (id: string) => boolean,
  ) => {
    const barW = panelW - 44;
    return items
      .map((item, idx) => {
        const y = panelY + 58 + idx * 60;
        const fast = isFastFn(item.id);
        const pre = item.id.includes("precompile");
        const val = useGz ? item.gzBytes : item.rawBytes;
        const w = Math.max(8, Math.round((val / maxVal) * barW));
        const badgeText = fast && item.reductionPct > 0 ? `-${item.reductionPct.toFixed(0)}%` : "";
        const displayLabel = SHORT_LABELS[item.id] ?? item.label;
        const barFill = fast ? "var(--bar-fast)" : pre ? "var(--bar-pre)" : "var(--bar-ref)";
        return `
    <g transform="translate(${panelX + 22}, ${y})">
      <text x="0" y="12" fill="${fast ? "var(--text)" : "var(--muted)"}" font-size="12" font-weight="${fast ? "600" : "500"}">${esc(displayLabel)}</text>
      ${
        badgeText
          ? `<rect x="${barW - 54}" y="-1" width="54" height="18" rx="9" fill="var(--badge-green-bg)" />
      <text x="${barW - 27}" y="11.5" text-anchor="middle" fill="var(--badge-green-text)" font-size="11" font-weight="700" class="mono">${esc(badgeText)}</text>`
          : ""
      }
      <rect x="0" y="21" width="${barW}" height="14" rx="4" fill="var(--track)" />
      <rect x="0" y="21" width="${w}" height="14" rx="4" fill="${barFill}" />
      <text x="0" y="49" fill="var(--subtle)" font-size="11" class="mono">${esc(fmtKb(item.rawBytes))} min  |  ${esc(fmtKb(item.gzBytes))} gz  |  ${esc(fmtKb(item.brBytes))} br</text>
    </g>`;
      })
      .join("\n");
  };

  const env = results.environment;
  const footerText = `Client JS built with Bun.build --minify (react & next externalized) | Gzip & Brotli shown | Bun ${env.bunVersion}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="next-fast-i18n vs next-intl default and precompiled client bundle size and RSC payload benchmark">
${SHARED_STYLE}
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="var(--bg)" stroke="var(--border)" />

  <!-- Header -->
  <text x="24" y="36" fill="var(--text)" font-size="19" font-weight="700">Client Bundle &amp; RSC Flight Payload: next-fast-i18n vs next-intl</text>
  <text x="24" y="58" fill="var(--muted)" font-size="13">Apples-to-apples browser JS (full ICU parity, zero plugin) and serialized RSC message bytes</text>

  <!-- Left panel: Client JS -->
  <rect x="${leftX}" y="${panelY}" width="${panelW}" height="${panelH}" rx="10" fill="var(--surface)" stroke="var(--border)" />
  <text x="${leftX + 22}" y="${panelY + 28}" fill="var(--text)" font-size="14" font-weight="700">Client JS Bundle (gzip &amp; brotli)</text>
  <text x="${leftX + 22}" y="${panelY + 45}" fill="var(--subtle)" font-size="11.5">Full ICU parity with zero next.config plugin</text>
  ${renderPanelBars(results.bundles, bundleMax, true, leftX, id => id.startsWith("fast-i18n"))}

  <!-- Right panel: RSC Payload -->
  <rect x="${rightX}" y="${panelY}" width="${panelW}" height="${panelH}" rx="10" fill="var(--surface)" stroke="var(--border)" />
  <text x="${rightX + 22}" y="${panelY + 28}" fill="var(--text)" font-size="14" font-weight="700">RSC Messages Payload (JSON + gzip)</text>
  <text x="${rightX + 22}" y="${panelY + 45}" fill="var(--subtle)" font-size="11.5">Full dictionary vs scoped slicing (both libs support slicing)</text>
  ${renderPanelBars(results.payloads, payloadMax, false, rightX, id => id.startsWith("fast-i18n"))}

  <!-- Footer -->
  <text x="24" y="${height - 18}" fill="var(--subtle)" font-size="11">${esc(footerText)}</text>
</svg>
`;
}

fs.writeFileSync(path.join(ROOT, "assets/bench-latency.svg"), buildLatencySvg());
fs.writeFileSync(path.join(ROOT, "assets/bench-payload.svg"), buildPayloadSvg());
console.log("Generated assets/bench-latency.svg and assets/bench-payload.svg");
