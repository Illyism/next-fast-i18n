"use client";

import { createNavigation, createTypedTranslations } from "next-fast-i18n/client";
import type { Messages } from "./config";
import { DEFAULT_LOCALE, LOCALES, TRAILING_SLASH } from "./config";

export const useTranslations = createTypedTranslations<Messages>();

export const { getPathname, Link, localizeHref, stripLocalePrefix, usePathname, useRouter } =
  createNavigation({
    defaultLocale: DEFAULT_LOCALE,
    locales: LOCALES,
    trailingSlash: TRAILING_SLASH,
  });
