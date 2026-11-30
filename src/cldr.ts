import type { LiteFormatter } from "./types.js";
import { formatGroupedInt, GROUP_SEPARATORS, normalizeBaseLocale } from "./utils.js";

const LONG_MONTH_STRINGS: Record<string, string> = {
  de: "Januar,Februar,März,April,Mai,Juni,Juli,August,September,Oktober,November,Dezember",
  en: "January,February,March,April,May,June,July,August,September,October,November,December",
  fr: "janvier,février,mars,avril,mai,juin,juillet,août,septembre,octobre,novembre,décembre",
  it: "gennaio,febbraio,marzo,aprile,maggio,giugno,luglio,agosto,settembre,ottobre,novembre,dicembre",
};

const MEDIUM_MONTH_STRINGS: Record<string, string> = {
  de: "Jan.,Feb.,März,Apr.,Mai,Juni,Juli,Aug.,Sept.,Okt.,Nov.,Dez.",
  fr: "janv.,févr.,mars,avr.,mai,juin,juil.,août,sept.,oct.,nov.,déc.",
};

let longMonthsCache: Record<string, readonly string[]> | null = null;
let mediumMonthsCache: Record<string, readonly string[]> | null = null;
const intlIntCache = new Map<string, Intl.NumberFormat>();
const intlDateCache = new Map<string, Intl.DateTimeFormat>();

function getMonths(base: string, long: boolean): readonly string[] | undefined {
  if (long) {
    if (!longMonthsCache) {
      longMonthsCache = Object.create(null) as Record<string, readonly string[]>;
      for (const k of Object.keys(LONG_MONTH_STRINGS)) {
        longMonthsCache[k] = LONG_MONTH_STRINGS[k].split(",");
      }
    }
    return longMonthsCache[base];
  }
  if (!mediumMonthsCache) {
    mediumMonthsCache = Object.create(null) as Record<string, readonly string[]>;
    for (const k of Object.keys(LONG_MONTH_STRINGS)) {
      const explicit = MEDIUM_MONTH_STRINGS[k];
      mediumMonthsCache[k] = explicit
        ? explicit.split(",")
        : LONG_MONTH_STRINGS[k].split(",").map(m => m.slice(0, 3));
    }
  }
  return mediumMonthsCache[base];
}

// Explicit CLDR grouping tables prevent Alpine Linux vs browser React #418 hydration drift.
export function formatInteger(value: number, locale: string): string {
  if (!Number.isFinite(value)) {
    return String(value);
  }
  const base = normalizeBaseLocale(locale);
  const sep = GROUP_SEPARATORS[base];
  if (sep !== undefined && Math.trunc(value) === value) {
    return formatGroupedInt(value, sep, base === "it");
  }
  let fmt = intlIntCache.get(locale);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    intlIntCache.set(locale, fmt);
  }
  return fmt.format(value);
}

export function formatDateCore(date: Date, locale: string, long: boolean): string {
  const base = normalizeBaseLocale(locale);
  const months = getMonths(base, long);
  if (!months) {
    const key = `${locale}|${long ? "l" : "m"}`;
    let fmt = intlDateCache.get(key);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat(locale, {
        dateStyle: long ? "long" : "medium",
        timeZone: "UTC",
      });
      intlDateCache.set(key, fmt);
    }
    return fmt.format(date);
  }
  const day = date.getUTCDate();
  const m = date.getUTCMonth();
  const y = date.getUTCFullYear();
  if (base === "de") {
    return long
      ? `${day}. ${months[m]} ${y}`
      : `${day < 10 ? `0${day}` : day}.${m < 9 ? `0${m + 1}` : m + 1}.${y}`;
  }
  return base === "fr" || base === "it" ? `${day} ${months[m]} ${y}` : `${months[m]} ${day}, ${y}`;
}

export function formatDateMedium(date: Date, locale: string): string {
  return formatDateCore(date, locale, false);
}

export function formatDateLong(date: Date, locale: string): string {
  return formatDateCore(date, locale, true);
}

export function createLiteFormatter(locale: string): LiteFormatter {
  return {
    dateTime(date: Date | number, options?: { dateStyle?: "medium" | "long" }) {
      const d = date instanceof Date ? date : new Date(date);
      return formatDateCore(d, locale, options?.dateStyle === "long");
    },
    number(value: number) {
      return formatInteger(value, locale);
    },
  };
}
