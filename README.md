# next-fast-i18n

Zero-dependency, server-first internationalization for **Next.js App Router** (Next.js 15/16, React 19, TypeScript 7).

- **27x to 39x faster** warm and cold-translator rendering than `next-intl` (9.1x to 28x faster even on fresh `JSON.parse` cold starts)
- **-82% client JS** (`3.74 KB` gzip vs `16.90 KB` gzip for provider + hooks + navigation; `2.77 KB` gzip core only)
- **-99% RSC Flight payload** by shipping only the exact namespaces each client island needs via `pickMessages()` and `<I18nMessages>`
- **Zero React `#418` hydration drift** with deterministic CLDR UTC date and integer formatters that produce identical output on Alpine Linux containers and every browser
- **Clean `308` URL-only routing** via Next.js 16 `proxy.ts` (`middleware.ts`) with zero `next-intl/plugin`, zero `307` cookie/Accept-Language redirects, unconditional `x-locale` anti-spoofing, and protocol-relative open-redirect protection
- **Zero runtime dependencies** (`next` and `react` are optional peer dependencies)

---

## Benchmarks vs `next-intl`

Every benchmark run first verifies **3,932 leaf keys across 4 locales (`en`, `de`, `fr`, `it`)** for exact output parity with `next-intl`, plus 48 CLDR dates and React 19 `t.rich()` zero-warning rendering, before timing 7 interleaved trials (alternating execution order every trial to remove JIT order bias).

![Translation Latency Benchmark: next-fast-i18n vs next-intl](https://raw.githubusercontent.com/Illyism/next-fast-i18n/main/assets/bench-latency.svg)

![Client JS Bundle and RSC Payload Benchmark: next-fast-i18n vs next-intl](https://raw.githubusercontent.com/Illyism/next-fast-i18n/main/assets/bench-payload.svg)

### Translation Latency (Median of 7 Interleaved Trials)

Measured on Bun 1.4.5 (arm64, macOS) against `next-intl@4.16.2` across 4 locales (`663` translation calls per locale on full-page workloads).

| Workload                                                  |  `next-intl` | `next-fast-i18n` |          Speedup |
| :-------------------------------------------------------- | -----------: | ---------------: | ---------------: |
| **W1** Full Page (Warm, 663 calls/locale)                 | 236.36 us/op |   **8.71 us/op** | **27.1x faster** |
| **W2** Full Page (Cold Translator / Warm Dict)            | 321.83 us/op |   **8.22 us/op** | **39.2x faster** |
| **W3** Full Page (True Cold, fresh `JSON.parse`)          | 302.00 us/op |  **33.13 us/op** |  **9.1x faster** |
| **W4** Sparse 5-Key Component (True Cold)                 |  25.90 us/op |   **1.33 us/op** | **19.5x faster** |
| **W5** Dynamic Plurals + Rich + Raw (Warm, 14 calls)      |  34.32 us/op |   **1.21 us/op** | **28.4x faster** |
| **W6** Dynamic Plurals + Rich + Raw (True Cold, 14 calls) | 155.98 us/op |   **5.64 us/op** | **27.7x faster** |

### Bundle Size & RSC Payload

| Measurement                                                  | Minified / Raw |     Gzipped | Delta vs `next-intl` |
| :----------------------------------------------------------- | -------------: | ----------: | -------------------: |
| `next-intl` client (provider + hooks + nav)                  |       52.98 KB |    16.90 KB |             baseline |
| `next-intl` core (provider + hooks, no nav)                  |       45.96 KB |    14.21 KB |               -13.2% |
| **`next-fast-i18n/client`** (provider + hooks + nav)         |    **9.60 KB** | **3.74 KB** |           **-81.9%** |
| **`next-fast-i18n`** (core only)                             |    **6.78 KB** | **2.77 KB** |           **-87.2%** |
| RSC `messages` prop: full dictionary (`en`, 15 namespaces)   |       67.23 KB |     5.82 KB |             baseline |
| RSC `messages` prop: full dictionary (`fr`, 15 namespaces)   |       72.89 KB |     6.06 KB |                +8.4% |
| **RSC `messages` prop: `pickMessages()` interactive island** |    **0.55 KB** | **0.34 KB** |           **-99.2%** |
| **RSC `messages` prop: `pickMessages()` public shell**       |    **0.69 KB** | **0.28 KB** |           **-99.0%** |

Reproduce these exact numbers and regenerate the SVG charts on your machine:

```bash
bun run build
bun run bench
```

---

## Install

```bash
bun add next-fast-i18n
# or
npm install next-fast-i18n
```

No Next.js config plugin (`withNextIntl`) is required. Keep `next.config.ts` clean.

---

## Package Entrypoints

| Entrypoint              | Purpose                                                                                                                                                                                                                                                                                                                                                                                              |
| :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next-fast-i18n`        | Core adaptive translator (`createTranslator`), `pickMessages`, `mergeMessages`, `hasLocale`, `resolvePath`, `formatMessage`, `formatRichMessage`, deterministic CLDR formatters (`formatDateMedium`, `formatDateLong`, `formatInteger`), routing helpers (`localizeHref`, `stripLocalePrefix`), and strict depth-bounded TypeScript 7 types (`MessageKey<T>`, `NamespaceKey<T>`, `MessageAt<T, P>`). |
| `next-fast-i18n/server` | Server Component factory (`createServerI18n`), `getTranslations` / `getT`, `getLocale`, `setRequestLocale`, `getClientMessages`, `getFormatter`, and React 19 `keyRichElement` auto-keying.                                                                                                                                                                                                          |
| `next-fast-i18n/client` | `"use client"` context and hooks: `<I18nProvider>`, `<I18nMessages>`, `useTranslations`, `createTypedTranslations`, `useLocale`, `useFormatter`, `createNavigation`, `Link`, `useRouter`, `usePathname`.                                                                                                                                                                                             |
| `next-fast-i18n/proxy`  | Next.js 16 `proxy.ts` (`middleware.ts`) locale router (`createLocaleProxy`) with `308` default-locale stripping, `req.nextUrl.clone()` standalone rewrites, unconditional `x-locale` header overwrite, and open-redirect guards.                                                                                                                                                                     |

---

## Quickstart (Next.js 16 App Router)

### 1. Define your locales and server i18n helper

```ts
// lib/config.ts
import type enMessages from "../messages/en.json";

export const LOCALES = ["en", "de", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const TRAILING_SLASH = false;

export type Messages = typeof enMessages;
```

```ts
// lib/i18n.ts
import { createServerI18n } from "next-fast-i18n/server";
import { DEFAULT_LOCALE, LOCALES, type Messages } from "./config";

export const {
  getClientMessages,
  getFormatter,
  getLocale,
  getMessages,
  getT,
  getTranslations,
  normalizeLocale,
  setRequestLocale,
} = createServerI18n<Messages, typeof LOCALES>({
  defaultLocale: DEFAULT_LOCALE,
  locales: LOCALES,
  loadMessages: locale => import(`../messages/${locale}.json`),
});
```

### 2. Wire `proxy.ts` (or `middleware.ts`)

```ts
// proxy.ts
import { createLocaleProxy } from "next-fast-i18n/proxy";
import { DEFAULT_LOCALE, LOCALES, TRAILING_SLASH } from "./lib/config";

export const config = {
  matcher: [
    "/((?!api|_next|_vercel|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|css|js|map|txt|xml)$).*)",
  ],
};

export default createLocaleProxy({
  defaultLocale: DEFAULT_LOCALE,
  locales: LOCALES,
  trailingSlash: TRAILING_SLASH,
});
```

Need custom auth, bot-gate, or redirect logic before locale routing? Call `localeProxy.resolve(pathname, search)` directly:

```ts
const localeProxy = createLocaleProxy({
  defaultLocale: DEFAULT_LOCALE,
  locales: LOCALES,
  trailingSlash: false,
});

const action = localeProxy.resolve(req.nextUrl.pathname, req.nextUrl.search);
// action is { type: "redirect", location, pathname, status: 308 }
//         | { type: "rewrite", pathname, locale }
//         | { type: "next", locale }
```

Security and Docker standalone behavior built into `createLocaleProxy`:

- Explicit default-locale URLs (`/en`, `/en/pricing?tier=pro`) issue a single permanent **308** redirect to `/` or `/pricing?tier=pro`.
- Unprefixed URLs (`/pricing`) clone `req.nextUrl` (`req.nextUrl.clone()`) for internal rewrites so Next.js standalone in Docker never leaks redirect loops.
- `x-locale` is **unconditionally overwritten** on every forwarded request, blocking spoofed client headers.
- Path boundaries are strictly checked: `/english` and `/deutsch` are never stripped as `/en` or `/de`.
- Protocol-relative paths (`/en//evil.com` or `//evil.com`) are collapsed before redirecting so they can never escape your origin.

### 3. Root locale layout with minimal shell payload

```tsx
// app/[locale]/layout.tsx
import { hasLocale } from "next-fast-i18n";
import { I18nProvider } from "next-fast-i18n/client";
import { notFound } from "next/navigation";
import { DEFAULT_LOCALE, LOCALES, TRAILING_SLASH } from "@/lib/config";
import { getClientMessages, setRequestLocale } from "@/lib/i18n";

export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(LOCALES, locale)) notFound();

  setRequestLocale(locale);

  // Only serialize tiny shell namespaces to the browser (~0.3 KB).
  const shellMessages = await getClientMessages(locale, ["nav", "locale"]);

  return (
    <html lang={locale} translate="no">
      <body>
        <I18nProvider
          defaultLocale={DEFAULT_LOCALE}
          locale={locale}
          locales={LOCALES}
          messages={shellMessages}
          trailingSlash={TRAILING_SLASH}
        >
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
```

### 4. Server Components + Scoped Client Islands (`pickMessages` & `<I18nMessages>`)

Keep static content strictly on the server (0 KB client JS), and pass only route-specific namespaces to interactive client islands via `<I18nMessages>`:

```tsx
// app/[locale]/page.tsx
import { I18nMessages } from "next-fast-i18n/client";
import { getClientMessages, getFormatter, getT, setRequestLocale } from "@/lib/i18n";
import { CostCalculator } from "./_components/cost-calculator";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [tHero, fmt, calcMessages] = await Promise.all([
    getT({ locale, namespace: "hero" }),
    getFormatter({ locale }),
    getClientMessages(locale, ["calculator"]),
  ]);

  return (
    <main>
      <h1>{tHero("title")}</h1>
      <p>
        {tHero.rich("richNote", {
          docs: chunks => <a href="#docs">{chunks}</a>,
        })}
      </p>
      <p>{fmt.dateTime(new Date("2026-11-29T12:00:00Z"), { dateStyle: "long" })}</p>

      {/* Deep-merges "calculator" into <I18nProvider> without duplicating root messages */}
      <I18nMessages messages={calcMessages}>
        <CostCalculator />
      </I18nMessages>
    </main>
  );
}
```

### 5. Pre-typed Client Hooks & Navigation

```ts
// lib/navigation.ts
"use client";

import { createNavigation, createTypedTranslations } from "next-fast-i18n/client";
import { DEFAULT_LOCALE, LOCALES, type Messages, TRAILING_SLASH } from "./config";

export const useTranslations = createTypedTranslations<Messages>();

export const { getPathname, Link, localizeHref, stripLocalePrefix, usePathname, useRouter } =
  createNavigation({
    defaultLocale: DEFAULT_LOCALE,
    locales: LOCALES,
    trailingSlash: TRAILING_SLASH,
  });
```

---

## TypeScript 7 Key & Namespace Autocomplete

`MessageKey<T>`, `NamespaceKey<T>`, and `MessageAt<T, P>` use a bounded recursion depth (`NextDepth = [1, 2, 3, 4, 5, never]`) so TypeScript 7 (`tsgo`) resolves full dot-path autocomplete on large multi-thousand-key JSON dictionaries without hitting `TS2589` ("Type instantiation is excessively deep and possibly infinite").

```ts
import type { MessageAt, MessageKey, NamespaceKey } from "next-fast-i18n";
import type en from "./messages/en.json";

type AnyNamespace = NamespaceKey<typeof en>; // "nav" | "hero" | "calculator" | ...
type HeroKey = MessageKey<MessageAt<typeof en, "hero">>; // "title" | "subtitle" | ...
```

---

## Deterministic CLDR Formatting (Zero React `#418` Hydration Drift)

Node/Bun inside minimal Alpine Linux Docker images frequently ships smaller or different ICU data than Chrome/Safari (for example narrow no-break spaces `\u202f` in French numbers or differing abbreviated month periods in German/French). Calling `Intl.DateTimeFormat` or `Intl.NumberFormat` during SSR and hydration triggers React `#418` hydration errors.

`next-fast-i18n` formats UTC dates and integer grouping with explicit CLDR tables (`en`, `de`, `fr`, `it` with clean fallback):

```ts
import { formatDateLong, formatDateMedium, formatInteger } from "next-fast-i18n";

formatDateMedium(new Date("2026-01-05T12:00:00Z"), "de"); // "05.01.2026"
formatDateMedium(new Date("2026-01-05T12:00:00Z"), "fr"); // "5 janv. 2026"
formatDateLong(new Date("2026-03-15T12:00:00Z"), "de"); // "15. März 2026"
formatInteger(1_234_567, "fr"); // "1\u202f234\u202f567"
```

Pair this with `formatDetection: { telephone: false }` in your root layout `metadata` so mobile Safari does not rewrite numeric strings into `<a>` tags before hydration.

---

## `global-error.tsx` and Turbopack JSON Tree-Shaking

Do **not** import `messages/en.json`, `messages/de.json`, or `messages/fr.json` inside `app/global-error.tsx` (even via a named property import like `import { Error } from "../messages/en.json"`). Turbopack bundles the entire JSON module on named JSON imports, which ships hundreds of kilobytes of every locale dictionary into the global error boundary chunk.

Instead, keep the ~10 error strings in a small standalone TypeScript constant (see [examples/nextjs-app/app/global-error.tsx](./examples/nextjs-app/app/global-error.tsx)) and optionally assert equality with your `messages/*.json#Error` block in your test suite.

---

## Migrating from `next-intl`

1. **Remove `next-intl/plugin`** from `next.config.ts`.
2. **Replace `createMiddleware` / `defineRouting`** with `createLocaleProxy` from `next-fast-i18n/proxy` in `proxy.ts` (or `middleware.ts`).
3. **Replace `i18n/request.ts`** with `createServerI18n` in `lib/i18n.ts` and export `getTranslations` / `getT`, `getLocale`, `setRequestLocale`, and `getClientMessages`.
4. **Replace `<NextIntlClientProvider messages={allMessages}>`** in your root layout with `<I18nProvider messages={await getClientMessages(locale, ["nav", "locale"])}>`, and wrap interactive page islands with `<I18nMessages messages={await getClientMessages(locale, ["islandNs"])}>`.
5. **Replace `createNavigation` from `next-intl/navigation`** with `createNavigation` from `next-fast-i18n/client`.
6. **Keep your existing JSON message files** (`{var}` interpolation, `{count, plural, =0 {...} one {# ...} other {# ...}}`, and `<tag>...</tag>` rich formatting are 100% compatible).

---

## Runnable Next.js 16 Example

See [`examples/nextjs-app/`](./examples/nextjs-app/) for a complete standalone Next.js 16 App Router app (`en`, `de`, `fr`) with `proxy.ts`, Server Components using `getT()`, a scoped `<I18nMessages>` interactive client calculator, and zero required environment variables:

```bash
cd examples/nextjs-app
bun install
bun run dev
```

---

## License

MIT
