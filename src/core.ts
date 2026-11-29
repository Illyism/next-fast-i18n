import type {
  MessageAt,
  MessageDictionary,
  MessageValue,
  NamespaceKey,
  RichNodeWrapper,
  RichTagFn,
  RichValues,
  TranslationValues,
  Translator,
  TypedTranslator,
} from "./types.js";

type BranchDesc = string | string[] | { desc: TemplateDesc; hasHash: boolean };

interface PluralDesc {
  exact: Map<number, BranchDesc> | null;
  one: BranchDesc | null;
  other: BranchDesc;
  varName: string;
}

type TemplateDesc = string | { exprs: (string | PluralDesc)[]; lits: string[]; raw: string };

interface RichDesc {
  parts: TemplateDesc | TemplateDesc[];
  raw: string;
  tags: (string | null)[] | null;
}

interface RootBucket {
  flat: boolean;
  misses: number;
  rich: Map<string, RichDesc> | null;
  slots: Map<string, TemplateDesc>;
  t: Translator | null;
  tBase: string;
  tPrefix: string;
  tWrap: RichNodeWrapper | undefined;
}

const FLATTEN_MISS_THRESHOLD = 12;

const GROUP_SEPARATORS: Record<string, string> = {
  de: ".",
  en: ",",
  fr: "\u202f",
  it: ".",
};

const MEDIUM_MONTHS: Record<string, readonly string[]> = {
  de: "Jan.,Feb.,März,Apr.,Mai,Juni,Juli,Aug.,Sept.,Okt.,Nov.,Dez.".split(","),
  en: "Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec".split(","),
  fr: "janv.,févr.,mars,avr.,mai,juin,juil.,août,sept.,oct.,nov.,déc.".split(","),
  it: "gen,feb,mar,apr,mag,giu,lug,ago,set,ott,nov,dic".split(","),
};

const LONG_MONTHS: Record<string, readonly string[]> = {
  de: "Januar,Februar,März,April,Mai,Juni,Juli,August,September,Oktober,November,Dezember".split(
    ",",
  ),
  en: "January,February,March,April,May,June,July,August,September,October,November,December".split(
    ",",
  ),
  fr: "janvier,février,mars,avril,mai,juin,juillet,août,septembre,octobre,novembre,décembre".split(
    ",",
  ),
  it: "gennaio,febbraio,marzo,aprile,maggio,giugno,luglio,agosto,settembre,ottobre,novembre,dicembre".split(
    ",",
  ),
};

const bucketCache = new WeakMap<MessageDictionary, RootBucket>();

function isUnsafeKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

function normalizeBaseLocale(locale: string): string {
  return locale.slice(0, 2).toLowerCase();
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
    if (isUnsafeKey(key)) {
      return undefined;
    }
    return Object.hasOwn(root, key) ? root[key] : undefined;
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

function flattenStrings(
  obj: MessageDictionary,
  prefix: string,
  out: Map<string, TemplateDesc>,
): void {
  for (const k of Object.keys(obj)) {
    if (isUnsafeKey(k)) {
      continue;
    }
    const v = obj[k];
    const full = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") {
      out.set(full, v);
    } else if (v && typeof v === "object") {
      flattenStrings(v, full, out);
    }
  }
}

// Explicit CLDR grouping tables prevent Alpine Linux vs browser React #418 hydration drift.
export function formatInteger(value: number, locale: string): string {
  if (!Number.isFinite(value)) {
    return String(value);
  }
  if (value === 0) {
    return "0";
  }
  const abs = value < 0 ? -value : value;
  if (abs < 1000) {
    return String(value);
  }
  const base = normalizeBaseLocale(locale);
  if (base === "it" && abs < 10_000) {
    return String(value);
  }
  const sep = GROUP_SEPARATORS[base] ?? ",";
  const digits = String(abs);
  let rem = digits.length % 3 || 3;
  let out = value < 0 ? `-${digits.slice(0, rem)}` : digits.slice(0, rem);
  while (rem < digits.length) {
    out += sep + digits.slice(rem, rem + 3);
    rem += 3;
  }
  return out;
}

function padTwo(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function formatDateMedium(date: Date, locale: string): string {
  const base = normalizeBaseLocale(locale);
  const day = date.getUTCDate();
  const monthIdx = date.getUTCMonth();
  const year = date.getUTCFullYear();
  if (base === "de") {
    return `${padTwo(day)}.${padTwo(monthIdx + 1)}.${year}`;
  }
  const months = MEDIUM_MONTHS[base] ?? MEDIUM_MONTHS.en;
  const month = months[monthIdx];
  if (base === "fr" || base === "it") {
    return `${day} ${month} ${year}`;
  }
  return `${month} ${day}, ${year}`;
}

export function formatDateLong(date: Date, locale: string): string {
  const base = normalizeBaseLocale(locale);
  const months = LONG_MONTHS[base] ?? LONG_MONTHS.en;
  const day = date.getUTCDate();
  const month = months[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  if (base === "de") {
    return `${day}. ${month} ${year}`;
  }
  if (base === "fr" || base === "it") {
    return `${day} ${month} ${year}`;
  }
  return `${month} ${day}, ${year}`;
}

function findMatchingBrace(input: string, openIdx: number): number {
  let depth = 1;
  for (let i = openIdx + 1; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    if (ch === 123) {
      depth += 1;
    } else if (ch === 125) {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

function compileBranchDesc(content: string): BranchDesc {
  const hasVar = content.includes("{");
  const hashIdx = content.indexOf("#");
  if (!hasVar && hashIdx === -1) {
    return content;
  }
  if (!hasVar) {
    return content.split("#");
  }
  return { desc: compileDesc(content), hasHash: hashIdx !== -1 };
}

function execBranchDesc(
  branch: BranchDesc,
  n: number,
  values: TranslationValues,
  base: string,
): string {
  if (typeof branch === "string") {
    return branch;
  }
  if (Array.isArray(branch)) {
    const num = formatInteger(n, base);
    return branch.length === 2 ? branch[0] + num + branch[1] : branch.join(num);
  }
  const out = execDesc(branch.desc, values, base);
  return branch.hasHash ? out.replaceAll("#", formatInteger(n, base)) : out;
}

function compilePluralDesc(varName: string, body: string): PluralDesc {
  let exact: Map<number, BranchDesc> | null = null;
  let one: BranchDesc | null = null;
  let other: BranchDesc = "";
  let cursor = 0;

  while (cursor < body.length) {
    const open = body.indexOf("{", cursor);
    if (open === -1) {
      break;
    }
    const close = findMatchingBrace(body, open);
    if (close === -1) {
      break;
    }
    const key = body.slice(cursor, open).trim();
    const branch = compileBranchDesc(body.slice(open + 1, close));
    cursor = close + 1;
    if (key.charCodeAt(0) === 61) {
      if (!exact) {
        exact = new Map();
      }
      exact.set(Number(key.slice(1)), branch);
    } else if (key === "one") {
      one = branch;
    } else if (key === "other") {
      other = branch;
    }
  }
  return { exact, one, other, varName };
}

function execPluralDesc(p: PluralDesc, values: TranslationValues, base: string): string {
  const raw = Number(values[p.varName]);
  const n = Number.isFinite(raw) ? raw : 0;
  const exactHit = p.exact?.get(n);
  if (exactHit !== undefined) {
    return execBranchDesc(exactHit, n, values, base);
  }
  const isOne = base === "fr" ? n === 0 || n === 1 : n === 1;
  return execBranchDesc(isOne && p.one !== null ? p.one : p.other, n, values, base);
}

function parseExprToken(expr: string): string | PluralDesc {
  const firstComma = expr.indexOf(",");
  if (firstComma === -1) {
    return expr;
  }
  const varName = expr.slice(0, firstComma).trim();
  const secondComma = expr.indexOf(",", firstComma + 1);
  if (secondComma !== -1 && expr.slice(firstComma + 1, secondComma).trim() === "plural") {
    return compilePluralDesc(varName, expr.slice(secondComma + 1));
  }
  return varName;
}

function compileDesc(raw: string): TemplateDesc {
  let open = raw.indexOf("{");
  if (open === -1) {
    return raw;
  }
  const lits: string[] = [];
  const exprs: (string | PluralDesc)[] = [];
  let cursor = 0;

  while (open !== -1) {
    lits.push(raw.slice(cursor, open));
    const close = findMatchingBrace(raw, open);
    if (close === -1) {
      lits[lits.length - 1] += raw.slice(open);
      cursor = raw.length;
      break;
    }
    exprs.push(parseExprToken(raw.slice(open + 1, close)));
    cursor = close + 1;
    open = raw.indexOf("{", cursor);
  }
  lits.push(cursor < raw.length ? raw.slice(cursor) : "");
  return { exprs, lits, raw };
}

function execDesc(d: TemplateDesc, values: TranslationValues | undefined, base: string): string {
  if (typeof d === "string") {
    return d;
  }
  if (!values) {
    return d.raw;
  }
  let out = d.lits[0];
  for (let i = 0; i < d.exprs.length; i += 1) {
    const e = d.exprs[i];
    if (typeof e === "string") {
      const v = values[e];
      out += v === undefined || v === null ? `{${e}}` : String(v);
    } else {
      out += execPluralDesc(e, values, base);
    }
    out += d.lits[i + 1];
  }
  return out;
}

function compileRichDesc(raw: string): RichDesc {
  if (!raw.includes("<")) {
    return { parts: compileDesc(raw), raw, tags: null };
  }
  const tags: (string | null)[] = [];
  const parts: TemplateDesc[] = [];
  let cursor = 0;

  while (cursor < raw.length) {
    const lt = raw.indexOf("<", cursor);
    if (lt === -1) {
      tags.push(null);
      parts.push(compileDesc(raw.slice(cursor)));
      break;
    }
    if (lt > cursor) {
      tags.push(null);
      parts.push(compileDesc(raw.slice(cursor, lt)));
    }
    const gt = raw.indexOf(">", lt + 1);
    if (gt === -1) {
      tags.push(null);
      parts.push(compileDesc(raw.slice(lt)));
      break;
    }
    const tag = raw.slice(lt + 1, gt);
    const closeToken = `</${tag}>`;
    const closeIdx = raw.indexOf(closeToken, gt + 1);
    if (closeIdx === -1) {
      tags.push(null);
      parts.push(raw.slice(lt, gt + 1));
      cursor = gt + 1;
      continue;
    }
    tags.push(tag);
    parts.push(compileDesc(raw.slice(gt + 1, closeIdx)));
    cursor = closeIdx + closeToken.length;
  }
  return { parts, raw, tags };
}

function execRichDesc<TNode = unknown>(
  rd: RichDesc,
  values: RichValues<TNode> | undefined,
  base: string,
  wrapNode?: RichNodeWrapper,
): string | (string | TNode)[] {
  if (!values) {
    return rd.raw;
  }
  const primitives = values as TranslationValues;
  if (rd.tags === null) {
    return execDesc(rd.parts as TemplateDesc, primitives, base);
  }
  const { tags } = rd;
  const parts = rd.parts as TemplateDesc[];
  const out = new Array<string | TNode>(tags.length);
  let allStrings = true;

  for (let i = 0; i < tags.length; i += 1) {
    const tag = tags[i];
    const part = parts[i];
    const str = typeof part === "string" ? part : execDesc(part, primitives, base);
    if (tag === null) {
      out[i] = str;
      continue;
    }
    const handler = values[tag];
    if (typeof handler !== "function") {
      out[i] = `<${tag}>${str}</${tag}>`;
      continue;
    }
    const rendered = (handler as RichTagFn<TNode>)([str]);
    if (typeof rendered === "string") {
      out[i] = rendered;
    } else {
      allStrings = false;
      out[i] = wrapNode ? (wrapNode(rendered, i) as TNode) : rendered;
    }
  }
  return allStrings ? (out as string[]).join("") : out;
}

export function formatMessage(
  template: string,
  locale: string,
  values?: TranslationValues,
): string {
  if (!(values && template.includes("{"))) {
    return template;
  }
  return execDesc(compileDesc(template), values, normalizeBaseLocale(locale));
}

export function formatRichMessage<TNode = unknown>(
  template: string,
  locale: string,
  values?: RichValues<TNode>,
  wrapNode?: RichNodeWrapper,
): string | (string | TNode)[] {
  if (!values) {
    return template;
  }
  return execRichDesc(compileRichDesc(template), values, normalizeBaseLocale(locale), wrapNode);
}

function getOrCreateBucket(root: MessageDictionary): RootBucket {
  let bucket = bucketCache.get(root);
  if (!bucket) {
    bucket = {
      flat: false,
      misses: 0,
      rich: null,
      slots: new Map(),
      t: null,
      tBase: "",
      tPrefix: "",
      tWrap: undefined,
    };
    bucketCache.set(root, bucket);
  }
  return bucket;
}

function resolveSlotMiss(
  root: MessageDictionary | undefined,
  bucket: RootBucket | null,
  slots: Map<string, TemplateDesc>,
  prefix: string,
  base: string,
  key: string,
  values: TranslationValues | undefined,
): string {
  if (!bucket || bucket.flat) {
    return prefix + key;
  }
  let entry: TemplateDesc | undefined;
  if (bucket.misses >= FLATTEN_MISS_THRESHOLD && root) {
    flattenStrings(root, "", slots);
    bucket.flat = true;
    entry = slots.get(key);
  } else {
    bucket.misses += 1;
    const val = resolvePath(root, key);
    if (typeof val === "string") {
      entry = val;
      slots.set(key, val);
    }
  }
  if (entry === undefined) {
    return prefix + key;
  }
  if (typeof entry !== "string") {
    return execDesc(entry, values, base);
  }
  if (values === undefined || !entry.includes("{")) {
    return entry;
  }
  const desc = compileDesc(entry);
  slots.set(key, desc);
  return execDesc(desc, values, base);
}

export function createTranslator<
  TMessages extends MessageDictionary = MessageDictionary,
  TNamespace extends NamespaceKey<TMessages> | undefined = undefined,
>(options: {
  locale: string;
  messages: TMessages;
  namespace?: TNamespace;
  wrapRichNode?: RichNodeWrapper;
}): TNamespace extends string
  ? TypedTranslator<MessageAt<TMessages, TNamespace>>
  : TypedTranslator<TMessages>;
export function createTranslator(options: {
  locale: string;
  messages: MessageDictionary;
  namespace?: string;
  wrapRichNode?: RichNodeWrapper;
}): Translator {
  const { locale, messages, namespace, wrapRichNode } = options;
  const resolved = namespace ? resolvePath(messages, namespace) : messages;
  const root =
    resolved && typeof resolved === "object" ? (resolved as MessageDictionary) : undefined;
  const prefix = namespace ? `${namespace}.` : "";
  const base = normalizeBaseLocale(locale);
  const bucket = root ? getOrCreateBucket(root) : null;

  if (
    bucket?.t &&
    bucket.tBase === base &&
    bucket.tPrefix === prefix &&
    bucket.tWrap === wrapRichNode
  ) {
    return bucket.t;
  }

  const slots = bucket ? bucket.slots : new Map<string, TemplateDesc>();

  const t = ((key: string, values?: TranslationValues): string => {
    const entry = slots.get(key);
    if (typeof entry === "string") {
      if (values === undefined || !entry.includes("{")) {
        return entry;
      }
      const desc = compileDesc(entry);
      slots.set(key, desc);
      return execDesc(desc, values, base);
    }
    if (entry !== undefined) {
      return execDesc(entry, values, base);
    }
    return resolveSlotMiss(root, bucket, slots, prefix, base, key, values);
  }) as Translator;

  t.rich = <TNode = unknown>(key: string, values?: RichValues<TNode>) => {
    let rich = bucket ? bucket.rich : null;
    if (!rich) {
      rich = new Map();
      if (bucket) {
        bucket.rich = rich;
      }
    }
    let rd = rich.get(key);
    if (rd === undefined) {
      const cached = slots.get(key);
      let raw: unknown;
      if (typeof cached === "string") {
        raw = cached;
      } else if (cached === undefined) {
        raw = resolvePath(root, key);
      } else {
        raw = cached.raw;
      }
      if (typeof raw !== "string") {
        return `${prefix}${key}`;
      }
      rd = compileRichDesc(raw);
      rich.set(key, rd);
    }
    return execRichDesc(rd, values, base, wrapRichNode);
  };

  t.raw = (key: string) => resolvePath(root, key);
  t.has = (key: string) => resolvePath(root, key) !== undefined;

  if (bucket && bucket.t === null) {
    bucket.t = t;
    bucket.tBase = base;
    bucket.tPrefix = prefix;
    bucket.tWrap = wrapRichNode;
  }

  return t;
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
    if (prevVal && typeof prevVal === "object" && nextVal && typeof nextVal === "object") {
      out[key] = mergeMessages(prevVal, nextVal);
    } else {
      out[key] = nextVal;
    }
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
      if (!existing || typeof existing !== "object") {
        target[seg] = {};
      } else {
        target[seg] = { ...existing };
      }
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
