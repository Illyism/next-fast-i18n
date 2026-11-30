"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { keyRichElement, useI18nContext } from "./client-shared.js";
import { createTranslator } from "./core.js";
import { createFormatter } from "./formatter.js";
import type {
  DateFormatter,
  MessageAt,
  MessageDictionary,
  NamespaceKey,
  TypedTranslator,
} from "./types.js";

export function useTranslations<
  TMessages extends MessageDictionary = MessageDictionary,
>(): TypedTranslator<TMessages, ReactNode>;
export function useTranslations<
  TMessages extends MessageDictionary = MessageDictionary,
  N extends NamespaceKey<TMessages> = NamespaceKey<TMessages>,
>(namespace: N): TypedTranslator<MessageAt<TMessages, N>, ReactNode>;
export function useTranslations(namespace?: string): TypedTranslator<MessageDictionary, ReactNode>;
export function useTranslations(namespace?: string): TypedTranslator<MessageDictionary, ReactNode> {
  const { formats, locale, messages, timeZone } = useI18nContext();
  return useMemo(
    () =>
      createTranslator({
        formats,
        locale,
        messages,
        namespace,
        timeZone,
        wrapRichNode: keyRichElement,
      }) as unknown as TypedTranslator<MessageDictionary, ReactNode>,
    [formats, locale, messages, namespace, timeZone],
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
  const { formats, locale, timeZone } = useI18nContext();
  return useMemo(() => createFormatter(locale, { formats, timeZone }), [formats, locale, timeZone]);
}

export type { I18nProviderProps, LocalizedLinkProps, NavigationConfig } from "./client-shared.js";
export {
  createNavigation,
  I18nMessages,
  I18nProvider,
  Link,
  localizeHref,
  stripLocalePrefix,
  useLocale,
  usePathname,
  useRouter,
} from "./client-shared.js";
