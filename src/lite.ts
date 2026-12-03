import type {
  MessageAt,
  MessageDictionary,
  NamespaceKey,
  RichNodeWrapper,
  RichTagFn,
  RichValues,
  TranslationValues,
  Translator,
  TypedTranslator,
} from "./types.js";
import {
  formatGroupedInt,
  GROUP_SEPARATORS,
  isUnsafeKey,
  normalizeBaseLocale,
  resolvePath,
} from "./utils.js";

type BranchDesc = TemplateDesc | string[];

interface PluralDesc {
  exact: Map<number, BranchDesc> | null;
  one: BranchDesc | null;
  other: BranchDesc;
  varName: string;
}

type TemplateDesc =
  | string
  | { k: 1; l0: string; l1: string; raw: string; v: string }
  | { exprs: (string | PluralDesc | null)[]; k: 2; lits: string[]; raw: string };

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
const bucketCache = new WeakMap<MessageDictionary, RootBucket>();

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

function formatLiteInt(value: number, base: string): string {
  if (!Number.isFinite(value)) {
    return String(value);
  }
  return formatGroupedInt(value, GROUP_SEPARATORS[base] ?? ",", base === "it");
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
  return compileDesc(content, true);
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
    const num = formatLiteInt(n, base);
    return branch.length === 2 ? branch[0] + num + branch[1] : branch.join(num);
  }
  return execDesc(branch, values, base, n);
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
      exact ??= new Map();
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

function compileDesc(raw: string, inPlural = false): TemplateDesc {
  let open = raw.indexOf("{");
  let hash = inPlural ? raw.indexOf("#") : -1;
  if (open === -1 && hash === -1) {
    return raw;
  }
  const lits: string[] = [];
  const exprs: (string | PluralDesc | null)[] = [];
  let cursor = 0;

  while (open !== -1 || hash !== -1) {
    if (hash !== -1 && (open === -1 || hash < open)) {
      lits.push(raw.slice(cursor, hash));
      exprs.push(null);
      cursor = hash + 1;
      hash = raw.indexOf("#", cursor);
      continue;
    }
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
    if (hash !== -1 && hash < cursor) {
      hash = raw.indexOf("#", cursor);
    }
  }
  lits.push(cursor < raw.length ? raw.slice(cursor) : "");
  if (exprs.length === 1 && typeof exprs[0] === "string") {
    return { k: 1, l0: lits[0], l1: lits[1], raw, v: exprs[0] };
  }
  return { exprs, k: 2, lits, raw };
}

function execDesc(
  d: TemplateDesc,
  values: TranslationValues | undefined,
  base: string,
  poundVal?: number,
): string {
  if (typeof d === "string") {
    return d;
  }
  if (!values) {
    return d.raw;
  }
  if (d.k === 1) {
    const v = values[d.v];
    return d.l0 + (v === undefined || v === null ? `{${d.v}}` : String(v)) + d.l1;
  }
  let out = d.lits[0];
  for (let i = 0; i < d.exprs.length; i += 1) {
    const e = d.exprs[i];
    if (e === null) {
      out += poundVal === undefined ? "#" : formatLiteInt(poundVal, base);
    } else if (typeof e === "string") {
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
    const rendered = (handler as RichTagFn<TNode, string>)([str]);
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

  const richImpl = <TNode = unknown>(key: string, values?: RichValues<TNode>) => {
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
      const raw =
        typeof cached === "string"
          ? cached
          : cached === undefined
            ? resolvePath(root, key)
            : cached.raw;
      if (typeof raw !== "string") {
        return `${prefix}${key}`;
      }
      rd = compileRichDesc(raw);
      rich.set(key, rd);
    }
    return execRichDesc(rd, values, base, wrapRichNode);
  };

  t.rich = richImpl;
  t.markup = richImpl;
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

export {
  createLiteFormatter as createFormatter,
  formatDateLong,
  formatDateMedium,
  formatInteger,
} from "./cldr.js";
export {
  createPathnameHelper,
  DEFAULT_LOCALE_HEADER,
  localizeHref,
  stripLocalePrefix,
} from "./routing.js";
export type {
  DateFormatter,
  LiteFormatter,
  MessageAt,
  MessageDictionary,
  MessageKey,
  MessageValue,
  NamespaceKey,
  RichNodeWrapper,
  RichTagFn,
  RichValues,
  TranslationPrimitive,
  TranslationValues,
  Translator,
  TypedTranslator,
} from "./types.js";
export { hasLocale, mergeMessages, pickMessages, resolvePath } from "./utils.js";
