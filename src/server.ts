import { headers } from "next/headers";
import type { ReactNode } from "react";
import { cache, cloneElement, isValidElement } from "react";
import { createTranslator } from "./core.js";
import { createFormatter } from "./formatter.js";
import { DEFAULT_LOCALE_HEADER } from "./routing.js";
import type {
  DateFormatter,
  FormatsConfig,
  MessageAt,
  MessageDictionary,
  NamespaceKey,
  Translator,
  TypedTranslator,
} from "./types.js";
import { hasLocale, pickMessages } from "./utils.js";

/**
 * React 19 warns when array children from t.rich() contain elements without keys.
 * Pass this as `wrapRichNode` (wired automatically by next-fast-i18n/server and next-fast-i18n/client).
 */
export function keyRichElement(node: unknown, index: number): unknown {
  return isValidElement(node) && node.key === null ? cloneElement(node, { key: index }) : node;
}

export { createFormatter } from "./formatter.js";

export interface GetLocaleOptions<TLocales extends readonly string[] = readonly string[]> {
  defaultLocale?: TLocales[number];
  localeHeader?: string;
  locales?: TLocales;
}

/**
 * Reads the validated locale from the request header set by `createLocaleProxy`.
 * Falls back to `defaultLocale` when called outside a request scope or with an invalid header.
 */
export async function getLocale<const TLocales extends readonly string[] = readonly string[]>(
  options?: GetLocaleOptions<TLocales>,
): Promise<TLocales[number]> {
  const headerName = options?.localeHeader ?? DEFAULT_LOCALE_HEADER;
  const fallback = (options?.defaultLocale ?? options?.locales?.[0] ?? "en") as TLocales[number];
  try {
    const raw = (await headers()).get(headerName);
    if (options?.locales) {
      return hasLocale(options.locales, raw) ? raw : fallback;
    }
    return (raw || fallback) as TLocales[number];
  } catch {
    return fallback;
  }
}

export interface StandaloneTranslationsOptions<
  TMessages extends MessageDictionary = MessageDictionary,
  TNamespace extends NamespaceKey<TMessages> | undefined = undefined,
> {
  formats?: FormatsConfig;
  locale: string;
  messages: TMessages | Promise<TMessages>;
  namespace?: TNamespace;
  timeZone?: string;
}

export async function getTranslations<
  TMessages extends MessageDictionary = MessageDictionary,
  TNamespace extends NamespaceKey<TMessages> | undefined = undefined,
>(
  options: StandaloneTranslationsOptions<TMessages, TNamespace>,
): Promise<
  TNamespace extends string
    ? TypedTranslator<MessageAt<TMessages, TNamespace>, ReactNode>
    : TypedTranslator<TMessages, ReactNode>
> {
  const resolvedMessages = await options.messages;
  return createTranslator({
    formats: options.formats,
    locale: options.locale,
    messages: resolvedMessages,
    namespace: options.namespace,
    timeZone: options.timeZone,
    wrapRichNode: keyRichElement,
  }) as unknown as TNamespace extends string
    ? TypedTranslator<MessageAt<TMessages, TNamespace>, ReactNode>
    : TypedTranslator<TMessages, ReactNode>;
}

export const getT = getTranslations;

export interface ServerI18nConfig<
  TMessages extends MessageDictionary,
  TLocales extends readonly string[],
> {
  defaultLocale: TLocales[number];
  formats?: FormatsConfig;
  loadMessages: (
    locale: TLocales[number],
  ) => Promise<TMessages | { default: TMessages }> | TMessages;
  localeHeader?: string;
  locales: TLocales;
  timeZone?: string;
}

function unwrapModuleDefault<TMessages extends MessageDictionary>(
  mod: TMessages | { default: TMessages },
): TMessages {
  if (
    mod &&
    typeof mod === "object" &&
    "default" in mod &&
    mod.default &&
    typeof mod.default === "object"
  ) {
    return mod.default as TMessages;
  }
  return mod as TMessages;
}

export interface BoundServerTranslations<TMessages extends MessageDictionary> {
  <N extends NamespaceKey<TMessages>>(
    options: N | { locale: string; namespace: N },
  ): Promise<TypedTranslator<MessageAt<TMessages, N>, ReactNode>>;
  (options?: { locale: string }): Promise<TypedTranslator<TMessages, ReactNode>>;
}

export function createServerI18n<
  TMessages extends MessageDictionary = MessageDictionary,
  const TLocales extends readonly string[] = readonly string[],
>(config: ServerI18nConfig<TMessages, TLocales>) {
  type AppLocale = TLocales[number];

  const {
    locales,
    defaultLocale,
    formats,
    loadMessages,
    localeHeader = DEFAULT_LOCALE_HEADER,
    timeZone,
  } = config;
  const dictionaryCache = new Map<AppLocale, Promise<TMessages>>();
  const translatorCache = new Map<string, Translator>();

  const getRequestLocaleStore = cache((): { locale?: AppLocale } => ({}));

  function normalizeLocale(candidate: unknown): AppLocale {
    return hasLocale(locales, candidate) ? candidate : defaultLocale;
  }

  function setRequestLocale(locale: string): void {
    getRequestLocaleStore().locale = normalizeLocale(locale);
  }

  async function resolveRequestLocale(): Promise<AppLocale> {
    const stored = getRequestLocaleStore().locale;
    if (stored) {
      return stored;
    }
    try {
      const raw = (await headers()).get(localeHeader);
      return normalizeLocale(raw);
    } catch {
      return defaultLocale;
    }
  }

  function getMessages(locale?: unknown): Promise<TMessages> {
    if (locale === undefined) {
      return resolveRequestLocale().then(resolved => getMessages(resolved));
    }
    const valid = normalizeLocale(locale);
    let pending = dictionaryCache.get(valid);
    if (!pending) {
      pending = Promise.resolve(loadMessages(valid)).then(unwrapModuleDefault);
      pending.catch(() => {
        dictionaryCache.delete(valid);
      });
      dictionaryCache.set(valid, pending);
    }
    return pending;
  }

  async function getClientMessages(
    locale: unknown,
    namespaces: readonly string[],
  ): Promise<MessageDictionary> {
    const messages = await getMessages(locale);
    return pickMessages(messages, namespaces);
  }

  async function resolveTranslator(locale: unknown, namespace?: string): Promise<Translator> {
    const valid = normalizeLocale(locale);
    const cacheKey = namespace ? `${valid}:${namespace}` : valid;
    const cached = translatorCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const messages = await getMessages(valid);
    const translator = createTranslator({
      formats,
      locale: valid,
      messages: messages as MessageDictionary,
      namespace,
      timeZone,
      wrapRichNode: keyRichElement,
    }) as Translator;
    translatorCache.set(cacheKey, translator);
    return translator;
  }

  const getBoundTranslations = (async (arg?: string | { locale: string; namespace?: string }) => {
    if (typeof arg === "string") {
      const locale = await resolveRequestLocale();
      return resolveTranslator(locale, arg);
    }
    if (arg && typeof arg === "object") {
      return resolveTranslator(arg.locale, arg.namespace);
    }
    const locale = await resolveRequestLocale();
    return resolveTranslator(locale);
  }) as unknown as BoundServerTranslations<TMessages>;

  async function getFormatter(options?: {
    locale?: string;
    now?: Date | number;
    timeZone?: string;
  }): Promise<DateFormatter> {
    const valid = options?.locale ? normalizeLocale(options.locale) : await resolveRequestLocale();
    return createFormatter(valid, {
      formats,
      now: options?.now,
      timeZone: options?.timeZone ?? timeZone,
    });
  }

  return {
    defaultLocale,
    getClientMessages,
    getFormatter,
    getLocale: resolveRequestLocale,
    getMessages,
    getT: getBoundTranslations,
    getTranslations: getBoundTranslations,
    localeHeader,
    locales,
    normalizeLocale,
    setRequestLocale,
  };
}

export { DEFAULT_LOCALE_HEADER } from "./routing.js";
export { hasLocale, pickMessages } from "./utils.js";
