import { formatDateCore } from "./cldr.js";
import {
  DATE_PRESETS,
  getDtFmt,
  getDtMap,
  getLocaleCache,
  getNumFmt,
  parseNumberStyle,
} from "./core.js";
import type { DateFormatter, FormatsConfig, RelativeTimeOptions } from "./types.js";
import { formatGroupedInt } from "./utils.js";

const L = "long";

const REL_STEPS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ["second", 1],
  ["minute", 60],
  ["hour", 3600],
  ["day", 86_400],
  ["week", 604_800],
  ["month", 2_628_000],
  ["year", 31_536_000],
];

function serializeOpts(options: Record<string, unknown> | undefined): string {
  if (!options) {
    return "";
  }
  let out = "";
  for (const k of Object.keys(options)) {
    if (options[k] !== undefined) {
      out += `${k}=${String(options[k])};`;
    }
  }
  return out;
}

export { formatDateLong, formatDateMedium, formatInteger } from "./cldr.js";

export function createFormatter(
  locale: string,
  config?: { formats?: FormatsConfig; now?: Date | number; timeZone?: string },
): DateFormatter {
  const lc = getLocaleCache(locale);
  const timeZone = config?.timeZone;
  const formats = config?.formats;
  const dtMap = getDtMap(lc, timeZone);
  const toDate = (v: Date | number) => (v instanceof Date ? v : new Date(v));

  const getDt = (options?: Intl.DateTimeFormatOptions | string) => {
    const resolved =
      typeof options === "string"
        ? (formats?.dateTime?.[options] ?? DATE_PRESETS[options])
        : options;
    const key =
      typeof options === "string"
        ? `n:${options}`
        : serializeOpts(resolved as Record<string, unknown>);
    return getDtFmt(dtMap, locale, key, resolved, timeZone);
  };

  return {
    dateTime(date: Date | number, options?: Intl.DateTimeFormatOptions | string) {
      const d = toDate(date);
      if (
        !timeZone &&
        (options === undefined ||
          (typeof options === "object" &&
            Object.keys(options).length === 1 &&
            (options.dateStyle === "medium" || options.dateStyle === L)))
      ) {
        return formatDateCore(d, locale, typeof options === "object" && options.dateStyle === L);
      }
      return getDt(options).format(d);
    },
    dateTimeRange(start, end, options) {
      return getDt(options).formatRange(toDate(start), toDate(end));
    },
    list(items, options) {
      const resolved = typeof options === "string" ? formats?.list?.[options] : options;
      const key =
        typeof options === "string"
          ? `n:${options}`
          : serializeOpts(resolved as Record<string, unknown>);
      lc.listMap ??= new Map();
      let fmt = lc.listMap.get(key);
      if (!fmt) {
        fmt = new Intl.ListFormat(locale, resolved);
        lc.listMap.set(key, fmt);
      }
      return fmt.format(items);
    },
    number(value, options) {
      if (options === undefined && lc.sep && Math.trunc(value) === value) {
        return formatGroupedInt(value, lc.sep, lc.base === "it");
      }
      const resolved =
        typeof options === "string"
          ? (formats?.number?.[options] ?? parseNumberStyle(options))
          : options;
      const key =
        typeof options === "string"
          ? `n:${options}`
          : serializeOpts(resolved as Record<string, unknown>);
      return getNumFmt(lc, locale, key, resolved).format(value);
    },
    relativeTime(dateOrValue, nowOrOptions) {
      const isDateOrNum = nowOrOptions instanceof Date || typeof nowOrOptions === "number";
      const opts = !isDateOrNum && nowOrOptions ? (nowOrOptions as RelativeTimeOptions) : undefined;
      const rawNow = isDateOrNum ? nowOrOptions : (opts?.now ?? config?.now);
      const diffSec =
        (toDate(dateOrValue).getTime() -
          (rawNow === undefined ? Date.now() : toDate(rawNow).getTime())) /
        1000;
      const abs = Math.abs(diffSec);
      let unit = opts?.unit;
      let div = 31_536_000;
      if (unit) {
        const match = REL_STEPS.find(([u]) => unit?.startsWith(u.slice(0, 2)));
        div = unit.startsWith("q") ? 7_884_000 : (match?.[1] ?? 1);
      } else {
        unit = "year";
        for (let i = 0; i < REL_STEPS.length - 1; i += 1) {
          if (abs < REL_STEPS[i + 1][1]) {
            [unit, div] = REL_STEPS[i];
            break;
          }
        }
      }
      const numeric = opts?.numeric ?? (unit === "second" ? "auto" : "always");
      const key = `${opts?.style ?? ""}|${numeric}`;
      lc.relMap ??= new Map();
      let fmt = lc.relMap.get(key);
      if (!fmt) {
        fmt = new Intl.RelativeTimeFormat(locale, { numeric, style: opts?.style });
        lc.relMap.set(key, fmt);
      }
      return fmt.format(Math.round(diffSec / div), unit);
    },
  };
}
