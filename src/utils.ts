import type { MessageDictionary, MessageValue } from "./types.js";

export const GROUP_SEPARATORS: Record<string, string> = {
  de: ".",
  en: ",",
  fr: "\u202f",
  it: ".",
};

export function isUnsafeKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

export function normalizeBaseLocale(locale: string): string {
  const dash = locale.indexOf("-");
  return (dash === -1 ? locale : locale.slice(0, dash)).toLowerCase();
}

export function hasLocale<const T extends readonly string[]>(
  locales: T,
  candidate: unknown,
): candidate is T[number] {
  return typeof candidate === "string" && locales.includes(candidate);
}

export function resolvePath(root: MessageDictionary | undefined, key: string): unknown {
  if (!root) {
    return undefined;
  }
  const dot = key.indexOf(".");
  if (dot === -1) {
    return !isUnsafeKey(key) && Object.hasOwn(root, key) ? root[key] : undefined;
  }
  let current: unknown = root;
  let start = 0;
  let nextDot = dot;
  while (current && typeof current === "object") {
    const segment = nextDot === -1 ? key.slice(start) : key.slice(start, nextDot);
    if (isUnsafeKey(segment) || !Object.hasOwn(current, segment)) {
      return undefined;
    }
    current = (current as MessageDictionary)[segment];
    if (nextDot === -1) {
      return current;
    }
    start = nextDot + 1;
    nextDot = key.indexOf(".", start);
  }
  return undefined;
}

export function formatGroupedInt(value: number, sep: string, isIt: boolean): string {
  if (value === 0) {
    return "0";
  }
  const abs = value < 0 ? -value : value;
  if (abs < 1000 || (isIt && abs < 10_000)) {
    return String(value);
  }
  if (abs < 1_000_000) {
    const hi = Math.trunc(abs / 1000);
    const lo = abs - hi * 1000;
    const loStr = lo < 10 ? `00${lo}` : lo < 100 ? `0${lo}` : String(lo);
    return value < 0 ? `-${hi}${sep}${loStr}` : `${hi}${sep}${loStr}`;
  }
  const digits = String(abs);
  let rem = digits.length % 3 || 3;
  let out = value < 0 ? `-${digits.slice(0, rem)}` : digits.slice(0, rem);
  while (rem < digits.length) {
    out += sep + digits.slice(rem, rem + 3);
    rem += 3;
  }
  return out;
}

export function mergeMessages(
  base: MessageDictionary,
  extra: MessageDictionary,
): MessageDictionary {
  const out: MessageDictionary = {};
  for (const key of Object.keys(base)) {
    if (!isUnsafeKey(key)) {
      out[key] = base[key];
    }
  }
  for (const key of Object.keys(extra)) {
    if (isUnsafeKey(key)) {
      continue;
    }
    const nextVal = extra[key];
    const prevVal = Object.hasOwn(out, key) ? out[key] : undefined;
    out[key] =
      prevVal && typeof prevVal === "object" && nextVal && typeof nextVal === "object"
        ? mergeMessages(prevVal, nextVal)
        : nextVal;
  }
  return out;
}

export function pickMessages(
  messages: MessageDictionary,
  namespaces: readonly string[],
): MessageDictionary {
  const sliced: MessageDictionary = {};
  for (const ns of namespaces) {
    const value = resolvePath(messages, ns);
    if (value === undefined) {
      continue;
    }
    if (!ns.includes(".")) {
      if (isUnsafeKey(ns)) {
        continue;
      }
      const prev = Object.hasOwn(sliced, ns) ? sliced[ns] : undefined;
      sliced[ns] =
        prev && typeof prev === "object" && value && typeof value === "object"
          ? mergeMessages(prev, value as MessageDictionary)
          : (value as MessageValue);
      continue;
    }
    const segments = ns.split(".");
    if (segments.some(isUnsafeKey)) {
      continue;
    }
    let target = sliced;
    for (let i = 0; i < segments.length - 1; i += 1) {
      const seg = segments[i];
      const existing = Object.hasOwn(target, seg) ? target[seg] : undefined;
      target[seg] = !existing || typeof existing !== "object" ? {} : { ...existing };
      target = target[seg] as MessageDictionary;
    }
    const leafKey = segments.at(-1) as string;
    const prevLeaf = Object.hasOwn(target, leafKey) ? target[leafKey] : undefined;
    target[leafKey] =
      prevLeaf && typeof prevLeaf === "object" && value && typeof value === "object"
        ? mergeMessages(prevLeaf, value as MessageDictionary)
        : (value as MessageValue);
  }
  return sliced;
}
