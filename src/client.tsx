"use client";

import NextLink from "next/link";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { cloneElement, createContext, isValidElement, useContext, useMemo } from "react";
import {
  createTranslator,
  formatDateLong,
  formatDateMedium,
  formatInteger,
  hasLocale,
  mergeMessages,
} from "./core.js";
import { createPathnameHelper, localizeHref, stripLocalePrefix } from "./routing.js";
import type {
  DateFormatter,
  MessageAt,
  MessageDictionary,
  NamespaceKey,
  TypedTranslator,
} from "./types.js";

interface I18nContextValue {
  defaultLocale: string;
  locale: string;
  locales: readonly string[];
  messages: MessageDictionary;
  trailingSlash: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

// React 19 warns when array children from t.rich() contain elements without keys.
function keyRichElement(node: unknown, index: number): unknown {
  return isValidElement(node) && node.key === null ? cloneElement(node, { key: index }) : node;
}

export interface I18nProviderProps {
  children: ReactNode;
  defaultLocale?: string;
  locale: string;
  locales?: readonly string[];
  messages: MessageDictionary;
  trailingSlash?: boolean;
}

export function I18nProvider({
  children,
  defaultLocale,
  locale,
  locales,
  messages,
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
      locale: validLocale,
      locales: resolvedLocales,
      messages,
      trailingSlash,
    }),
    [resolvedDefault, validLocale, resolvedLocales, messages, trailingSlash],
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

function useI18nContext(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("next-fast-i18n client hooks require an enclosing <I18nProvider>");
  }
  return ctx;
}

export function useLocale<TLocale extends string = string>(): TLocale {
  return useI18nContext().locale as TLocale;
}

export function useTranslations<
  TMessages extends MessageDictionary = MessageDictionary,
>(): TypedTranslator<TMessages, ReactNode>;
export function useTranslations<
  TMessages extends MessageDictionary = MessageDictionary,
  N extends NamespaceKey<TMessages> = NamespaceKey<TMessages>,
>(namespace: N): TypedTranslator<MessageAt<TMessages, N>, ReactNode>;
export function useTranslations(namespace?: string): TypedTranslator<MessageDictionary, ReactNode>;
export function useTranslations(namespace?: string): TypedTranslator<MessageDictionary, ReactNode> {
  const { locale, messages } = useI18nContext();
  return useMemo(
    () =>
      createTranslator({
        locale,
        messages,
        namespace,
        wrapRichNode: keyRichElement,
      }) as unknown as TypedTranslator<MessageDictionary, ReactNode>,
    [locale, messages, namespace],
  );
}

export interface BoundClientTranslations<TMessages extends MessageDictionary> {
  (): TypedTranslator<TMessages, ReactNode>;
  <N extends NamespaceKey<TMessages>>(
    namespace: N,
  ): TypedTranslator<MessageAt<TMessages, N>, ReactNode>;
}

/**
 * Creates a pre-typed `useTranslations` hook bound to your app's `Messages` schema
 * so client components get full key and namespace autocomplete without repeating generics.
 */
export function createTypedTranslations<
  TMessages extends MessageDictionary,
>(): BoundClientTranslations<TMessages> {
  return ((namespace?: string) =>
    useTranslations(namespace)) as unknown as BoundClientTranslations<TMessages>;
}

export function useFormatter(): DateFormatter {
  const { locale } = useI18nContext();
  return useMemo<DateFormatter>(
    () => ({
      dateTime(date: Date, opts?: { dateStyle?: "medium" | "long" }) {
        return opts?.dateStyle === "long"
          ? formatDateLong(date, locale)
          : formatDateMedium(date, locale);
      },
      number(value: number) {
        return formatInteger(value, locale);
      },
    }),
    [locale],
  );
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
    () => ({
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
      push: (href: string, options?: { locale?: string; scroll?: boolean }) => {
        const targetLocale = options?.locale ?? locale;
        const clean = stripLocalePrefix(href, locales);
        const localized = localizeHref(clean, targetLocale, defaultLocale, trailingSlash);
        router.push(
          localized as never,
          options?.scroll === undefined ? undefined : { scroll: options.scroll },
        );
      },
      replace: (href: string, options?: { locale?: string; scroll?: boolean }) => {
        const targetLocale = options?.locale ?? locale;
        const clean = stripLocalePrefix(href, locales);
        const localized = localizeHref(clean, targetLocale, defaultLocale, trailingSlash);
        router.replace(
          localized as never,
          options?.scroll === undefined ? undefined : { scroll: options.scroll },
        );
      },
      prefetch: (href: string, options?: { locale?: string }) => {
        const targetLocale = options?.locale ?? locale;
        const clean = stripLocalePrefix(href, locales);
        const localized = localizeHref(clean, targetLocale, defaultLocale, trailingSlash);
        router.prefetch(localized as never);
      },
    }),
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

export function Link({ href, locale: targetLocale, ...rest }: LocalizedLinkProps) {
  const { defaultLocale, locale, locales, trailingSlash } = useI18nContext();
  const resolvedLocale = targetLocale ?? locale;
  const cleanHref =
    href.startsWith("/") && !href.startsWith("//") ? stripLocalePrefix(href, locales) : href;
  return (
    <NextLink
      href={localizeHref(cleanHref, resolvedLocale, defaultLocale, trailingSlash) as never}
      {...rest}
    />
  );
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
  function BoundLink({ href, locale: targetLocale, ...rest }: LocalizedLinkProps<AppLocale>) {
    const ctx = useContext(I18nContext);
    const resolvedLocale = targetLocale ?? ctx?.locale ?? defaultLocale;
    const cleanHref =
      href.startsWith("/") && !href.startsWith("//") ? stripLocalePrefix(href, locales) : href;
    return (
      <NextLink
        href={localizeHref(cleanHref, resolvedLocale, defaultLocale, trailingSlash) as never}
        {...rest}
      />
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
      () => ({
        back: () => router.back(),
        forward: () => router.forward(),
        refresh: () => router.refresh(),
        push: (href: string, options?: { locale?: AppLocale; scroll?: boolean }) => {
          const targetLocale = options?.locale ?? activeLocale;
          const clean = stripLocalePrefix(href, locales);
          const localized = localizeHref(clean, targetLocale, defaultLocale, trailingSlash);
          router.push(
            localized as never,
            options?.scroll === undefined ? undefined : { scroll: options.scroll },
          );
        },
        replace: (href: string, options?: { locale?: AppLocale; scroll?: boolean }) => {
          const targetLocale = options?.locale ?? activeLocale;
          const clean = stripLocalePrefix(href, locales);
          const localized = localizeHref(clean, targetLocale, defaultLocale, trailingSlash);
          router.replace(
            localized as never,
            options?.scroll === undefined ? undefined : { scroll: options.scroll },
          );
        },
        prefetch: (href: string, options?: { locale?: AppLocale }) => {
          const targetLocale = options?.locale ?? activeLocale;
          const clean = stripLocalePrefix(href, locales);
          const localized = localizeHref(clean, targetLocale, defaultLocale, trailingSlash);
          router.prefetch(localized as never);
        },
      }),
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
