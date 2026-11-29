import type enMessages from "../messages/en.json";

export const LOCALES = ["en", "de", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const TRAILING_SLASH = false;

export type Messages = typeof enMessages;
