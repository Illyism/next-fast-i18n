"use client";

import NextLink from "next/link";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { cloneElement, createContext, isValidElement, useContext, useMemo } from "react";
import { createPathnameHelper, localizeHref, stripLocalePrefix } from "./routing.js";
import type { FormatsConfig, MessageDictionary } from "./types.js";
import { hasLocale, mergeMessages } from "./utils.js";

export interface I18nContextValue {
  defaultLocale: string;
  formats?: FormatsConfig;
  locale: string;
  locales: readonly string[];
  messages: MessageDictionary;
  timeZone?: string;
  trailingSlash: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function keyRichElement(node: unknown, index: number): unknown {
  return isValidElement(node) && node.key === null ? cloneElement(node, { key: index }) : node;
}

export function useI18nContext(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("next-fast-i18n client hooks require an enclosing <I18nProvider>");
  }
  return ctx;
}

function buildLocalizedRouter<TLocale extends string>(
  router: ReturnType<typeof useNextRouter>,
  activeLocale: string,
  defaultLocale: string,
  locales: readonly string[],
  trailingSlash: boolean,
) {
  const resolveHref = (href: string, targetLocale?: string) =>
    localizeHref(
      stripLocalePrefix(href, locales),
      targetLocale ?? activeLocale,
      defaultLocale,
      trailingSlash,
    );

  return {
    back: () => router.back(),
    forward: () => router.forward(),
    prefetch: (href: string, options?: { locale?: TLocale }) => {
      router.prefetch(resolveHref(href, options?.locale) as never);
    },
    push: (href: string, options?: { locale?: TLocale; scroll?: boolean }) => {
      router.push(
        resolveHref(href, options?.locale) as never,
        options?.scroll === undefined ? undefined : { scroll: options.scroll },
      );
    },
    refresh: () => router.refresh(),
    replace: (href: string, options?: { locale?: TLocale; scroll?: boolean }) => {
      router.replace(
        resolveHref(href, options?.locale) as never,
        options?.scroll === undefined ? undefined : { scroll: options.scroll },
      );
    },
  };
}

function renderLocalizedLink(
  { href, locale: targetLocale, ...rest }: LocalizedLinkProps,
  activeLocale: string,
  defaultLocale: string,
  locales: readonly string[],
  trailingSlash: boolean,
) {
  const cleanHref =
    href.startsWith("/") && !href.startsWith("//") ? stripLocalePrefix(href, locales) : href;
  return (
    <NextLink
      href={
        localizeHref(cleanHref, targetLocale ?? activeLocale, defaultLocale, trailingSlash) as never
      }
      {...rest}
    />
  );
}

export interface I18nProviderProps {
  children: ReactNode;
  defaultLocale?: string;
  formats?: FormatsConfig;
  locale: string;
  locales?: readonly string[];
  messages: MessageDictionary;
  timeZone?: string;
  trailingSlash?: boolean;
}

export function I18nProvider({
  children,
  defaultLocale,
  formats,
  locale,
  locales,
  messages,
  timeZone,
  trailingSlash = false,
}: I18nProviderProps) {
  const resolvedLocales = useMemo(
    () => (locales && locales.length > 0 ? locales : [locale]),
    [locales, locale],
  );
  const resolvedDefault = defaultLocale ?? resolvedLocales[0];
  const validLocale = hasLocale(resolvedLocales, locale) ? locale : resolvedDefault;

  const value = useMemo<I18nContextValue>(
    () => ({
      defaultLocale: resolvedDefault,
      formats,
      locale: validLocale,
      locales: resolvedLocales,
      messages,
      timeZone,
      trailingSlash,
    }),
    [resolvedDefault, formats, validLocale, resolvedLocales, messages, timeZone, trailingSlash],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Deep-merges additional route-scoped client messages into the enclosing <I18nProvider>
 * without re-serializing or duplicating the parent's root messages.
 */
export function I18nMessages({
  children,
  messages,
}: {
  children: ReactNode;
  messages: MessageDictionary;
}) {
  const parent = useI18nContext();
  const value = useMemo<I18nContextValue>(
    () => ({
      ...parent,
      messages: mergeMessages(parent.messages, messages),
    }),
    [parent, messages],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useLocale<TLocale extends string = string>(): TLocale {
  return useI18nContext().locale as TLocale;
}

export function usePathname(): string {
  const pathname = useNextPathname();
  const { locales } = useI18nContext();
  return stripLocalePrefix(pathname, locales);
}

export function useRouter() {
  const router = useNextRouter();
  const { defaultLocale, locale, locales, trailingSlash } = useI18nContext();
  return useMemo(
    () => buildLocalizedRouter<string>(router, locale, defaultLocale, locales, trailingSlash),
    [router, defaultLocale, locale, locales, trailingSlash],
  );
}

export type LocalizedLinkProps<TLocale extends string = string> = Omit<
  ComponentProps<typeof NextLink>,
  "href"
> & {
  href: string;
  locale?: TLocale;
};

export function Link(props: LocalizedLinkProps) {
  const { defaultLocale, locale, locales, trailingSlash } = useI18nContext();
  return renderLocalizedLink(props, locale, defaultLocale, locales, trailingSlash);
}

export interface NavigationConfig<TLocales extends readonly string[]> {
  defaultLocale: TLocales[number];
  locales: TLocales;
  trailingSlash?: boolean;
}

/**
 * Creates strongly-typed locale-aware navigation primitives (`Link`, `useRouter`,
 * `usePathname`, `getPathname`) bound to your app's routing config.
 */
export function createNavigation<const TLocales extends readonly string[]>(
  config: NavigationConfig<TLocales>,
) {
  type AppLocale = TLocales[number];
  const { locales, defaultLocale, trailingSlash = false } = config;
  const getPathname = createPathnameHelper({ defaultLocale, locales, trailingSlash });

  // biome-ignore lint/correctness/noComponentHookFactories: factory is invoked once at module scope
  function BoundLink(props: LocalizedLinkProps<AppLocale>) {
    const ctx = useContext(I18nContext);
    return renderLocalizedLink(
      props,
      ctx?.locale ?? defaultLocale,
      defaultLocale,
      locales,
      trailingSlash,
    );
  }

  // biome-ignore lint/correctness/noComponentHookFactories: factory is invoked once at module scope
  function useBoundPathname(): string {
    const pathname = useNextPathname();
    return stripLocalePrefix(pathname, locales);
  }

  // biome-ignore lint/correctness/noComponentHookFactories: factory is invoked once at module scope
  function useBoundRouter() {
    const router = useNextRouter();
    const ctx = useContext(I18nContext);
    const activeLocale = ctx?.locale ?? defaultLocale;
    return useMemo(
      () =>
        buildLocalizedRouter<AppLocale>(
          router,
          activeLocale,
          defaultLocale,
          locales,
          trailingSlash,
        ),
      [router, activeLocale],
    );
  }

  return {
    Link: BoundLink,
    getPathname,
    localizeHref: (href: string, locale: AppLocale | string) =>
      localizeHref(href, locale, defaultLocale, trailingSlash),
    stripLocalePrefix: (pathname: string) => stripLocalePrefix(pathname, locales),
    usePathname: useBoundPathname,
    useRouter: useBoundRouter,
  };
}

export { localizeHref, stripLocalePrefix } from "./routing.js";
