import { createServerI18n } from "next-fast-i18n/server";
import type { Messages } from "./config";
import { DEFAULT_LOCALE, LOCALES } from "./config";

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
