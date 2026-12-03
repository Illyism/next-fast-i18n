export const DEFAULT_LOCALE_HEADER = "x-locale";

export function isProtocolRelative(value: string): boolean {
  return value.startsWith("//") || value.startsWith("/\\");
}

/**
 * Strips a leading locale segment from an app path while preserving query strings,
 * hash fragments, protocol-relative URLs, and path segment boundaries
 * (so "/english" and "/deutsch" are never mistaken for "/en" or "/de").
 */
export function stripLocalePrefix(pathname: string, locales: readonly string[]): string {
  if (!pathname.startsWith("/") || isProtocolRelative(pathname)) {
    return pathname;
  }
  for (const loc of locales) {
    const prefix = `/${loc}`;
    if (pathname === prefix) {
      return "/";
    }
    if (pathname.startsWith(prefix)) {
      const next = pathname[prefix.length];
      if (next === "/") {
        const rest = pathname.slice(prefix.length);
        return isProtocolRelative(rest) ? rest.replace(/^[/\\]+/u, "/") : rest;
      }
      if (next === "?" || next === "#") {
        return `/${pathname.slice(prefix.length)}`;
      }
    }
  }
  return pathname;
}

/**
 * Adds a locale prefix for non-default locales while preserving external links,
 * protocol-relative URLs ("//evil.com", "/\\evil.com"), query strings, and hash fragments.
 */
export function localizeHref(
  href: string,
  locale: string,
  defaultLocale: string,
  trailingSlash = false,
): string {
  if (!href.startsWith("/") || isProtocolRelative(href) || locale === defaultLocale) {
    return href;
  }
  const prefix = `/${locale}`;
  if (
    href === prefix ||
    href.startsWith(`${prefix}/`) ||
    href.startsWith(`${prefix}?`) ||
    href.startsWith(`${prefix}#`)
  ) {
    return href;
  }
  if (href === "/") {
    return trailingSlash ? `${prefix}/` : prefix;
  }
  if (!trailingSlash && (href.startsWith("/?") || href.startsWith("/#"))) {
    return `${prefix}${href.slice(1)}`;
  }
  return `${prefix}${href}`;
}

export function createPathnameHelper<const TLocales extends readonly string[]>(config: {
  locales: TLocales;
  defaultLocale: TLocales[number];
  trailingSlash?: boolean;
}) {
  const { locales, defaultLocale, trailingSlash = false } = config;
  return function getPathname({
    href,
    locale,
  }: {
    href: string;
    locale: TLocales[number] | string;
  }): string {
    const cleanHref = stripLocalePrefix(href, locales);
    return localizeHref(cleanHref, locale, defaultLocale, trailingSlash);
  };
}
