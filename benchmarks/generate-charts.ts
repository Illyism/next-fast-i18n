#!/usr/bin/env bun
/**
 * Generates publication-grade SVG benchmark charts from benchmarks/results.json.
 * Readable in both GitHub light mode and GitHub dark mode via prefers-color-scheme
 * with clean explicit card frames and zero text overlap.
 */
import fs from "node:fs";
import path from "node:path";

interface LatencyRow {
  fastUs: number;
  id: string;
  name: string;
  nextIntlUs: number;
  shortLabel: string;
  speedup: number;
  subtitle: string;
}

interface SizeRow {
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

// ── Chart 1: Latency Comparison (W1-W6) ──────────────────────────────────────
function buildLatencySvg(): string {
  const width = 920;
  const headerH = 104;
  const rowH = 74;
  const footerH = 44;
  const height = headerH + results.latency.length * rowH + footerH;

  const labelX = 28;
  const chartX = 242;
  const chartW = 430;
  const valueX = chartX + chartW + 16;
  const badgeW = 106;
  const badgeX = width - 28 - badgeW;

  const rowsSvg = results.latency
    .map((row, idx) => {
      const y = headerH + idx * rowH;
      const maxVal = Math.max(row.nextIntlUs, row.fastUs, 1);
      const refW = Math.max(8, Math.round((row.nextIntlUs / maxVal) * chartW));
      const fastW = Math.max(6, Math.round((row.fastUs / maxVal) * chartW));
      const divider =
        idx > 0
          ? `<line x1="28" y1="${y}" x2="${width - 28}" y2="${y}" stroke="var(--border)" stroke-width="1" />`
          : "";

      return `
  ${divider}
  <g transform="translate(0, ${y})">
    <text x="${labelX}" y="30" fill="var(--text)" font-size="13.5" font-weight="600">${esc(row.shortLabel)}</text>
    <text x="${labelX}" y="49" fill="var(--subtle)" font-size="11.5">${esc(row.subtitle)}</text>

    <!-- next-intl bar -->
    <rect x="${chartX}" y="14" width="${chartW}" height="18" rx="4" fill="var(--track)" />
    <rect x="${chartX}" y="14" width="${refW}" height="18" rx="4" fill="var(--bar-ref)" />
    <text x="${valueX}" y="27.5" fill="var(--muted)" font-size="12" class="mono">${esc(fmtUs(row.nextIntlUs))}</text>

    <!-- fast-i18n bar -->
    <rect x="${chartX}" y="39" width="${chartW}" height="18" rx="4" fill="var(--track)" />
    <rect x="${chartX}" y="39" width="${fastW}" height="18" rx="4" fill="var(--bar-fast)" />
    <text x="${valueX}" y="52.5" fill="var(--text)" font-size="12" font-weight="700" class="mono">${esc(fmtUs(row.fastUs))}</text>

    <!-- Speedup pill -->
    <rect x="${badgeX}" y="22" width="${badgeW}" height="28" rx="14" fill="var(--badge-bg)" />
    <text x="${badgeX + badgeW / 2}" y="40.5" text-anchor="middle" fill="var(--badge-text)" font-size="12" font-weight="700" class="mono">${row.speedup.toFixed(1)}x faster</text>
  </g>`;
    })
    .join("\n");

  const env = results.environment;
  const footerText = `Median of 7 interleaved trials (lower is better) | ${env.pageCallsPerLocale} calls/page x 4 locales | Bun ${env.bunVersion} | next-intl ${env.nextIntlVersion}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="next-fast-i18n vs next-intl translation latency benchmark">
${SHARED_STYLE}
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="var(--bg)" stroke="var(--border)" />

  <!-- Header -->
  <text x="28" y="38" fill="var(--text)" font-size="19" font-weight="700">Translation Latency: next-fast-i18n vs next-intl</text>
  <text x="28" y="60" fill="var(--muted)" font-size="13">Per-locale render cost across warm, cold translator, true cold JSON, and dynamic ICU workloads (lower is better)</text>

  <!-- Legend -->
  <g transform="translate(28, 78)">
    <rect x="0" y="0" width="12" height="12" rx="3" fill="var(--bar-fast)" />
    <text x="18" y="10.5" fill="var(--text)" font-size="12" font-weight="600">next-fast-i18n</text>
    <rect x="130" y="0" width="12" height="12" rx="3" fill="var(--bar-ref)" />
    <text x="148" y="10.5" fill="var(--muted)" font-size="12">next-intl ${esc(env.nextIntlVersion)}</text>
  </g>

  ${rowsSvg}

  <line x1="28" y1="${height - footerH}" x2="${width - 28}" y2="${height - footerH}" stroke="var(--border)" stroke-width="1" />
  <text x="28" y="${height - 17}" fill="var(--subtle)" font-size="11">${esc(footerText)}</text>
</svg>
`;
}

// ── Chart 2: Bundle Size & RSC Payload Comparison ────────────────────────────
const SHORT_LABELS: Record<string, string> = {
  "fast-i18n-client": "next-fast-i18n/client (provider + hooks + nav)",
  "fast-i18n-core": "next-fast-i18n (core only)",
  "fast-i18n-island": "pickMessages() (interactive island)",
  "fast-i18n-shell": "pickMessages() (public shell)",
  "next-intl-core": "next-intl core (no navigation)",
  "next-intl-en": "Full dictionary (en, 15 namespaces)",
  "next-intl-fr": "Full dictionary (fr, 15 namespaces)",
  "next-intl-full": "next-intl (provider + hooks + nav)",
};

function buildPayloadSvg(): string {
  const width = 920;
  const height = 436;
  const panelW = 424;
  const leftX = 24;
  const rightX = 472;
  const panelY = 78;
  const panelH = 308;

  const bundleMax = Math.max(...results.bundles.map(b => b.rawBytes), 1);
  const payloadMax = Math.max(...results.payloads.map(p => p.rawBytes), 1);

  const renderPanelBars = (
    items: SizeRow[],
    maxBytes: number,
    panelX: number,
    isFastFn: (id: string) => boolean,
  ) => {
    const barW = panelW - 44;
    return items
      .map((item, idx) => {
        const y = panelY + 58 + idx * 60;
        const fast = isFastFn(item.id);
        const w = Math.max(8, Math.round((item.rawBytes / maxBytes) * barW));
        const badgeText = fast && item.reductionPct > 0 ? `-${item.reductionPct.toFixed(0)}%` : "";
        const displayLabel = SHORT_LABELS[item.id] ?? item.label;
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
      <rect x="0" y="21" width="${w}" height="14" rx="4" fill="${fast ? "var(--bar-fast)" : "var(--bar-ref)"}" />
      <text x="0" y="49" fill="var(--subtle)" font-size="11" class="mono">${esc(fmtKb(item.rawBytes))} min  |  ${esc(fmtKb(item.gzBytes))} gz</text>
    </g>`;
      })
      .join("\n");
  };

  const env = results.environment;
  const footerText = `Client JS built with Bun.build --minify (react & next externalized) | RSC payload measured as JSON.stringify + gzip | Bun ${env.bunVersion}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="next-fast-i18n vs next-intl client bundle size and RSC payload benchmark">
${SHARED_STYLE}
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="var(--bg)" stroke="var(--border)" />

  <!-- Header -->
  <text x="24" y="36" fill="var(--text)" font-size="19" font-weight="700">Client Bundle &amp; RSC Flight Payload: next-fast-i18n vs next-intl</text>
  <text x="24" y="58" fill="var(--muted)" font-size="13">Minified browser JS shipped to client islands and serialized message bytes crossing the RSC boundary (smaller is better)</text>

  <!-- Left panel: Client JS -->
  <rect x="${leftX}" y="${panelY}" width="${panelW}" height="${panelH}" rx="10" fill="var(--surface)" stroke="var(--border)" />
  <text x="${leftX + 22}" y="${panelY + 28}" fill="var(--text)" font-size="14" font-weight="700">Client JS Bundle (minified + gzip)</text>
  <text x="${leftX + 22}" y="${panelY + 45}" fill="var(--subtle)" font-size="11.5">Provider, hooks, and localized navigation</text>
  ${renderPanelBars(results.bundles, bundleMax, leftX, id => id.startsWith("fast-i18n"))}

  <!-- Right panel: RSC Payload -->
  <rect x="${rightX}" y="${panelY}" width="${panelW}" height="${panelH}" rx="10" fill="var(--surface)" stroke="var(--border)" />
  <text x="${rightX + 22}" y="${panelY + 28}" fill="var(--text)" font-size="14" font-weight="700">RSC Messages Payload (JSON + gzip)</text>
  <text x="${rightX + 22}" y="${panelY + 45}" fill="var(--subtle)" font-size="11.5">Full dictionary vs scoped pickMessages() slices</text>
  ${renderPanelBars(results.payloads, payloadMax, rightX, id => id.startsWith("fast-i18n"))}

  <!-- Footer -->
  <text x="24" y="${height - 18}" fill="var(--subtle)" font-size="11">${esc(footerText)}</text>
</svg>
`;
}

fs.writeFileSync(path.join(ROOT, "assets/bench-latency.svg"), buildLatencySvg());
fs.writeFileSync(path.join(ROOT, "assets/bench-payload.svg"), buildPayloadSvg());
console.log("Generated assets/bench-latency.svg and assets/bench-payload.svg");
