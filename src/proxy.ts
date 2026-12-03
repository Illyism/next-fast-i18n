import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { DEFAULT_LOCALE_HEADER, isProtocolRelative } from "./routing.js";

export interface LocaleProxyConfig {
  defaultLocale: string;
  /**
   * Request header unconditionally overwritten with the URL-derived locale
   * to prevent clients from spoofing the locale header.
   * @default "x-locale"
   */
  localeHeader?: string;
  locales: readonly string[];
  /**
   * Optional canonical origin resolver for 308 redirects behind reverse proxies
   * (e.g. Docker standalone where req.nextUrl may report an internal host).
   */
  origin?: string | ((req: NextRequest) => string);
  /**
   * Whether canonical URLs keep a trailing slash.
   * @default false
   */
  trailingSlash?: boolean;
}

export type LocaleProxyAction =
  | { locale: string; type: "next" }
  | { locale: string; pathname: string; type: "rewrite" }
  | { location: string; pathname: string; status: 308; type: "redirect" };

export interface LocaleProxyHandler {
  handle: (req: NextRequest) => NextResponse;
  localeHeader: string;
  resolve: (pathname: string, search?: string) => LocaleProxyAction;
  (req: NextRequest): NextResponse;
}

function normalizeRedirectPath(pathname: string, trailingSlash: boolean): string {
  const collapsed = isProtocolRelative(pathname) ? pathname.replace(/^[/\\]+/u, "/") : pathname;
  if (trailingSlash) {
    return collapsed.endsWith("/") ? collapsed : `${collapsed}/`;
  }
  if (collapsed.length > 1 && collapsed.endsWith("/")) {
    return collapsed.slice(0, -1);
  }
  return collapsed;
}

/**
 * Handles URL-only locale routing for Next.js 16 `proxy.ts` (or `middleware.ts`):
 * - Strips explicit default-locale prefixes with a single permanent 308 redirect
 * - Clones `req.nextUrl` for internal rewrites so Docker standalone never leaks redirects
 * - Unconditionally overwrites `x-locale` to block request header spoofing
 * - Guards protocol-relative `//evil.com` redirects and `/english` / `/deutsch` path boundaries
 */
export function createLocaleProxy(config: LocaleProxyConfig): LocaleProxyHandler {
  const {
    defaultLocale,
    locales,
    localeHeader = DEFAULT_LOCALE_HEADER,
    origin,
    trailingSlash = false,
  } = config;
  const nonDefaultLocales = new Set(locales.filter(loc => loc !== defaultLocale));
  const defaultPrefix = `/${defaultLocale}`;

  function resolve(pathname: string, search = ""): LocaleProxyAction {
    if (isProtocolRelative(pathname)) {
      const target = normalizeRedirectPath(pathname, trailingSlash);
      return { location: `${target}${search}`, pathname: target, status: 308, type: "redirect" };
    }

    if (pathname === defaultPrefix || pathname.startsWith(`${defaultPrefix}/`)) {
      const stripped = pathname.slice(defaultPrefix.length) || "/";
      const target = normalizeRedirectPath(stripped, trailingSlash);
      return { location: `${target}${search}`, pathname: target, status: 308, type: "redirect" };
    }

    if (trailingSlash && !pathname.endsWith("/")) {
      const target = `${pathname}/`;
      return { location: `${target}${search}`, pathname: target, status: 308, type: "redirect" };
    }

    const secondSlash = pathname.indexOf("/", 1);
    const firstSegment = secondSlash === -1 ? pathname.slice(1) : pathname.slice(1, secondSlash);
    if (nonDefaultLocales.has(firstSegment)) {
      return { locale: firstSegment, type: "next" };
    }

    const rewritten =
      pathname === "/"
        ? trailingSlash
          ? `${defaultPrefix}/`
          : defaultPrefix
        : `${defaultPrefix}${pathname}`;
    return { locale: defaultLocale, pathname: rewritten, type: "rewrite" };
  }

  function handle(req: NextRequest): NextResponse {
    const { pathname, search } = req.nextUrl;
    const action = resolve(pathname, search);

    if (action.type === "redirect") {
      if (origin) {
        const base = typeof origin === "function" ? origin(req) : origin;
        const redirectUrl = new URL(action.location, base);
        if (redirectUrl.pathname.startsWith("//")) {
          redirectUrl.pathname = redirectUrl.pathname.replace(/^\/+/u, "/");
        }
        return NextResponse.redirect(redirectUrl, action.status);
      }
      const redirectUrl = req.nextUrl.clone();
      redirectUrl.pathname = action.pathname;
      redirectUrl.search = search;
      return NextResponse.redirect(redirectUrl, action.status);
    }

    // Unconditionally overwrite the locale header so clients cannot spoof x-locale.
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set(localeHeader, action.locale);

    if (action.type === "rewrite") {
      const rewriteUrl = req.nextUrl.clone();
      rewriteUrl.pathname = action.pathname;
      return NextResponse.rewrite(rewriteUrl, {
        request: { headers: requestHeaders },
      });
    }

    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  const handler = handle as LocaleProxyHandler;
  handler.handle = handle;
  handler.localeHeader = localeHeader;
  handler.resolve = resolve;
  return handler;
}

export { DEFAULT_LOCALE_HEADER } from "./routing.js";
