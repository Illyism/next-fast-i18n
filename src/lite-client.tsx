"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { createLiteFormatter } from "./cldr.js";
import { keyRichElement, useI18nContext } from "./client-shared.js";
import { createTranslator } from "./lite.js";
import type {
  LiteFormatter,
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

export function createTypedTranslations<
  TMessages extends MessageDictionary,
>(): BoundClientTranslations<TMessages> {
  return ((namespace?: string) =>
    useTranslations(namespace)) as unknown as BoundClientTranslations<TMessages>;
}

export function useFormatter(): LiteFormatter {
  const { locale } = useI18nContext();
  return useMemo(() => createLiteFormatter(locale), [locale]);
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
