import type {
  FormatsConfig,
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

interface PluralNode<T> {
  cats: Record<string, T> | null;
  exact: Map<number, T> | null;
  k: 1;
  off: number;
  one: T | null;
  ord: boolean;
  other: T;
  v: string;
}

interface SelectNode<T> {
  cases: Record<string, T>;
  k: 2;
  other: T;
  v: string;
}

interface NumberExpr {
  k: 3;
  key: string;
  opts: Intl.NumberFormatOptions | null;
  style: string;
  v: string;
}

interface DateTimeExpr {
  k: 4;
  key: string;
  opts: Intl.DateTimeFormatOptions;
  style: string;
  v: string;
}

type ComplexExpr =
  | PluralNode<BranchDesc>
  | SelectNode<BranchDesc>
  | NumberExpr
  | DateTimeExpr
  | { k: 5 };
type Expr = string | ComplexExpr;

const HASH_EXPR: ComplexExpr = { k: 5 };

type CompiledTemplate =
  | { k: 0; lit: string; raw: string }
  | { k: 1; l0: string; l1: string; raw: string; v: string }
  | { e: ComplexExpr; k: 2; l0: string; l1: string; raw: string }
  | { exprs: Expr[]; k: 3; lits: string[]; raw: string };

type TemplateDesc = string | CompiledTemplate;

type RichNode =
  | string
  | { children: RichNode[]; k: 5; tag: string }
  | { expr: Expr; k: 6 }
  | { k: 7 }
  | PluralNode<RichNode[]>
  | SelectNode<RichNode[]>;

interface RichDesc {
  nodes: RichNode[] | null;
  plain: TemplateDesc | null;
  raw: string;
}

interface LocaleCache {
  ascii: boolean | null;
  base: string;
  dtMaps: Map<string, Map<string, Intl.DateTimeFormat>>;
  listMap: Map<string, Intl.ListFormat> | null;
  numDef: Intl.NumberFormat | null;
  numInt: Intl.NumberFormat | null;
  numMap: Map<string, Intl.NumberFormat>;
  pk: 0 | 1 | 2 | 3;
  prCard: Intl.PluralRules | null;
  prOrd: Intl.PluralRules | null;
  relMap: Map<string, Intl.RelativeTimeFormat> | null;
  sep: string;
}

interface FormatContext {
  dtMap: Map<string, Intl.DateTimeFormat>;
  formats: FormatsConfig | undefined;
  lc: LocaleCache;
  locale: string;
  timeZone: string | undefined;
}

interface RootBucket {
  flat: boolean;
  misses: number;
  rich: Map<string, RichDesc> | null;
  slots: Map<string, TemplateDesc>;
  t: Translator | null;
  tFormats: FormatsConfig | undefined;
  tLocale: string;
  tPrefix: string;
  tTimeZone: string | undefined;
  tWrap: RichNodeWrapper | undefined;
}

const FLATTEN_MISS_THRESHOLD = 12;
const N = "numeric";
const S = "short";
const L = "long";

export const DATE_PRESETS: Record<string, Intl.DateTimeFormatOptions> = {
  full: { day: N, month: L, weekday: L, year: N },
  long: { day: N, month: L, year: N },
  medium: { day: N, month: S, year: N },
  short: { day: N, month: N, year: "2-digit" },
};

const TIME_LONG: Intl.DateTimeFormatOptions = {
  hour: N,
  minute: N,
  second: N,
  timeZoneName: S,
};

const TIME_PRESETS: Record<string, Intl.DateTimeFormatOptions> = {
  full: TIME_LONG,
  long: TIME_LONG,
  medium: { hour: N, minute: N, second: N },
  short: { hour: N, minute: N },
};

const PK_ONE = "|en|de|it|es|nl|sv|da|nb|no|fi|el|bg|hu|tr|";
const PK_ZERO_ONE = "|fr|pt|";
const PK_OTHER = "|ja|zh|ko|vi|th|id|";

const bucketCache = new WeakMap<MessageDictionary, RootBucket>();
const localeCacheMap = new Map<string, LocaleCache>();

export function getLocaleCache(locale: string): LocaleCache {
  let lc = localeCacheMap.get(locale);
  if (!lc) {
    const base = normalizeBaseLocale(locale);
    const tok = `|${base}|`;
    lc = {
      ascii: null,
      base,
      dtMaps: new Map(),
      listMap: null,
      numDef: null,
      numInt: null,
      numMap: new Map(),
      pk: PK_ONE.includes(tok) ? 1 : PK_ZERO_ONE.includes(tok) ? 2 : PK_OTHER.includes(tok) ? 3 : 0,
      prCard: null,
      prOrd: null,
      relMap: null,
      sep: GROUP_SEPARATORS[base] ?? "",
    };
    localeCacheMap.set(locale, lc);
  }
  return lc;
}

export function getDtMap(
  lc: LocaleCache,
  timeZone: string | undefined,
): Map<string, Intl.DateTimeFormat> {
  const tzKey = timeZone ?? "";
  let map = lc.dtMaps.get(tzKey);
  if (!map) {
    map = new Map();
    lc.dtMaps.set(tzKey, map);
  }
  return map;
}

function makeFormatContext(
  locale: string,
  formats?: FormatsConfig,
  timeZone?: string,
): FormatContext {
  const lc = getLocaleCache(locale);
  return { dtMap: getDtMap(lc, timeZone), formats, lc, locale, timeZone };
}

export function getNumFmt(
  lc: LocaleCache,
  locale: string,
  key: string,
  options: Intl.NumberFormatOptions | undefined,
): Intl.NumberFormat {
  let fmt = lc.numMap.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, options);
    lc.numMap.set(key, fmt);
  }
  return fmt;
}

export function getDtFmt(
  dtMap: Map<string, Intl.DateTimeFormat>,
  locale: string,
  key: string,
  options: Intl.DateTimeFormatOptions | undefined,
  timeZone: string | undefined,
): Intl.DateTimeFormat {
  let fmt = dtMap.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(
      locale,
      timeZone && !options?.timeZone ? { ...options, timeZone } : options,
    );
    dtMap.set(key, fmt);
  }
  return fmt;
}

function hasIcuQuote(raw: string, inPlural: boolean, inRich: boolean): boolean {
  if (!raw.includes("'")) {
    return false;
  }
  return (
    raw.includes("''") ||
    raw.includes("'{") ||
    raw.includes("'}") ||
    (inPlural && raw.includes("'#")) ||
    (inRich && raw.includes("'<"))
  );
}

function prepareEscaped(raw: string): TemplateDesc {
  const compiled = compileDesc(raw);
  return typeof compiled === "string" && compiled.includes("{")
    ? { k: 0, lit: compiled, raw }
    : compiled;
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
      out.set(full, hasIcuQuote(v, false, false) ? prepareEscaped(v) : v);
    } else if (v && typeof v === "object") {
      flattenStrings(v, full, out);
    }
  }
}

function formatNumberLocale(value: number, ctx: FormatContext): string {
  const { lc } = ctx;
  if (Number.isFinite(value) && Math.trunc(value) === value) {
    if (lc.sep) {
      return formatGroupedInt(value, lc.sep, lc.base === "it");
    }
    if (value >= 0 && value < 1000) {
      if (lc.ascii === null) {
        lc.numDef ??= new Intl.NumberFormat(ctx.locale);
        lc.ascii = lc.numDef.format(123) === "123";
      }
      if (lc.ascii) {
        return String(value);
      }
    }
  }
  lc.numDef ??= new Intl.NumberFormat(ctx.locale);
  return lc.numDef.format(value);
}

export function parseNumberStyle(style: string): Intl.NumberFormatOptions | undefined {
  if (!style) {
    return undefined;
  }
  if (style === "integer") {
    return { maximumFractionDigits: 0 };
  }
  if (style === "percent" || style === "currency") {
    return { style };
  }
  if (!style.startsWith("::")) {
    return undefined;
  }
  const opts: Intl.NumberFormatOptions = {};
  for (const tok of style.slice(2).trim().split(/\s+/u)) {
    if (tok.startsWith("currency/")) {
      opts.style = "currency";
      opts.currency = tok.slice(9);
    } else if (tok === "percent") {
      opts.style = "percent";
    } else if (tok.startsWith("compact-")) {
      opts.notation = "compact";
      opts.compactDisplay = tok.slice(8) as "short" | "long";
    } else if (tok === "group-off") {
      opts.useGrouping = false;
    } else if (tok.startsWith("sign-")) {
      const s = tok.slice(5);
      if (s === "accounting") {
        opts.currencySign = s;
      } else {
        opts.signDisplay = (
          s === "except-zero" ? "exceptZero" : s
        ) as Intl.NumberFormatOptions["signDisplay"];
      }
    } else if (tok.startsWith("measure-unit/")) {
      const dash = tok.indexOf("-", 13);
      if (dash !== -1) {
        opts.style = "unit";
        opts.unit = tok.slice(dash + 1);
      }
    } else if (tok.startsWith(".")) {
      let min = 0;
      let max = 0;
      for (let i = 1; i < tok.length; i += 1) {
        const c = tok.charCodeAt(i);
        if (c === 48) {
          min += 1;
          max += 1;
        } else if (c === 35) {
          max += 1;
        } else if (c === 42) {
          max = 20;
        }
      }
      opts.minimumFractionDigits = min;
      opts.maximumFractionDigits = max;
    }
  }
  return opts;
}

function isQuoteTrigger(ch: number, inPlural: boolean, inRich: boolean): boolean {
  return ch === 123 || ch === 125 || (inPlural && ch === 35) || (inRich && ch === 60);
}

function scanIcu(
  input: string,
  inPlural: boolean,
  inRich: boolean,
  onSpecial: (ch: number, idx: number, lit: string) => number,
): string {
  const hasQuote = hasIcuQuote(input, inPlural, inRich);
  let buf = "";
  let start = 0;
  let i = 0;
  let inQuote = false;

  while (i < input.length) {
    if (!hasQuote && !inRich && !inPlural) {
      const open = input.indexOf("{", i);
      if (open === -1) {
        return start === 0 ? input : buf + input.slice(start);
      }
      const nextIdx = onSpecial(123, open, buf + input.slice(start, open));
      buf = "";
      i = nextIdx;
      start = nextIdx;
      continue;
    }
    const ch = input.charCodeAt(i);
    if (hasQuote && ch === 39) {
      const next = input.charCodeAt(i + 1);
      if (next === 39) {
        buf += input.slice(start, i + 1);
        i += 2;
        start = i;
        continue;
      }
      if (inQuote || isQuoteTrigger(next, inPlural, inRich)) {
        buf += input.slice(start, i);
        inQuote = !inQuote;
        i += 1;
        start = i;
        continue;
      }
    }
    if (!inQuote && (ch === 123 || (inPlural && ch === 35) || (inRich && ch === 60))) {
      const nextIdx = onSpecial(ch, i, buf + input.slice(start, i));
      if (nextIdx !== i) {
        buf = "";
        i = nextIdx;
        start = nextIdx;
        continue;
      }
    }
    i += 1;
  }
  return start === 0 && !buf ? input : buf + input.slice(start);
}

function findMatchingBrace(input: string, openIdx: number, hasQuote: boolean): number {
  let depth = 1;
  if (!hasQuote) {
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
  let inQuote = false;
  for (let i = openIdx + 1; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    if (ch === 39) {
      const next = input.charCodeAt(i + 1);
      if (next === 39) {
        i += 1;
      } else if (inQuote || next === 123 || next === 125 || next === 35 || next === 60) {
        inQuote = !inQuote;
      }
      continue;
    }
    if (!inQuote) {
      if (ch === 123) {
        depth += 1;
      } else if (ch === 125) {
        depth -= 1;
        if (depth === 0) {
          return i;
        }
      }
    }
  }
  return -1;
}

function parseBranches<T>(
  body: string,
  isPlural: boolean,
  ord: boolean,
  compileBranch: (src: string) => T,
  emptyBranch: T,
) {
  let exact: Map<number, T> | null = null;
  let cats: Record<string, T> | null = isPlural ? null : (Object.create(null) as Record<string, T>);
  let one: T | null = null;
  let other: T = emptyBranch;
  let off = 0;
  let cursor = 0;
  const hasQuote = hasIcuQuote(body, isPlural, true);

  if (isPlural && !ord) {
    const trimmed = body.trimStart();
    if (trimmed.startsWith("offset:")) {
      let end = 7;
      while (end < trimmed.length && trimmed.charCodeAt(end) > 32) {
        end += 1;
      }
      const parsed = Number(trimmed.slice(7, end));
      if (Number.isFinite(parsed)) {
        off = parsed;
      }
      cursor = body.length - trimmed.length + end;
    }
  }

  while (cursor < body.length) {
    const open = body.indexOf("{", cursor);
    if (open === -1) {
      break;
    }
    const close = findMatchingBrace(body, open, hasQuote);
    if (close === -1) {
      break;
    }
    const key = body.slice(cursor, open).trim();
    const branch = compileBranch(body.slice(open + 1, close));
    cursor = close + 1;
    if (isPlural && key.charCodeAt(0) === 61) {
      exact ??= new Map();
      exact.set(Number(key.slice(1)), branch);
    } else if (isPlural && key === "one") {
      one = branch;
    } else if (key === "other") {
      other = branch;
    } else if (key) {
      cats ??= Object.create(null) as Record<string, T>;
      cats[key] = branch;
    }
  }
  return { cats, exact, off, one, other };
}

function compileBranchDesc(content: string, inPlural: boolean): BranchDesc {
  if (!content.includes("{")) {
    if (inPlural && content.includes("#")) {
      if (!content.includes("'")) {
        return content.split("#");
      }
      const parts: string[] = [];
      const tail = scanIcu(content, true, false, (ch, idx, lit) => {
        if (ch === 35) {
          parts.push(lit);
          return idx + 1;
        }
        return idx;
      });
      if (parts.length > 0) {
        parts.push(tail);
        return parts;
      }
      return tail;
    }
    return content.includes("'") ? scanIcu(content, inPlural, false, (_ch, idx) => idx) : content;
  }
  return compileDescInternal(content, inPlural);
}

function execBranchDesc(
  branch: BranchDesc,
  adjusted: number,
  values: TranslationValues,
  ctx: FormatContext,
): string {
  if (typeof branch === "string") {
    return branch;
  }
  if (Array.isArray(branch)) {
    const num = formatNumberLocale(adjusted, ctx);
    return branch.length === 2 ? branch[0] + num + branch[1] : branch.join(num);
  }
  return execDesc(branch, values, ctx, adjusted);
}

function pickPlural<T>(
  p: PluralNode<T>,
  values: TranslationValues,
  ctx: FormatContext,
): [T, number] {
  const rawVal = values[p.v];
  const n =
    typeof rawVal === "number" ? (Number.isFinite(rawVal) ? rawVal : 0) : Number(rawVal) || 0;
  const adjusted = n - p.off;
  const exactHit = p.exact?.get(n);
  if (exactHit !== undefined) {
    return [exactHit, adjusted];
  }
  const { lc } = ctx;
  let cat: string;
  if (
    !p.ord &&
    lc.pk !== 0 &&
    adjusted >= 0 &&
    adjusted < 1_000_000 &&
    Math.trunc(adjusted) === adjusted
  ) {
    cat =
      lc.pk === 1
        ? adjusted === 1
          ? "one"
          : "other"
        : lc.pk === 2
          ? adjusted <= 1
            ? "one"
            : "other"
          : "other";
  } else if (p.ord) {
    lc.prOrd ??= new Intl.PluralRules(ctx.locale, { type: "ordinal" });
    cat = lc.prOrd.select(adjusted);
  } else {
    lc.prCard ??= new Intl.PluralRules(ctx.locale);
    cat = lc.prCard.select(adjusted);
  }
  const branch =
    cat === "one" && p.one !== null
      ? p.one
      : cat === "other"
        ? p.other
        : (p.cats?.[cat] ?? p.other);
  return [branch, adjusted];
}

function parseExprCore(expr: string, asRich: boolean): Expr | RichNode {
  const c1 = expr.indexOf(",");
  if (c1 === -1) {
    const v = expr.trim();
    return asRich ? { expr: v, k: 6 } : v;
  }
  const v = expr.slice(0, c1).trim();
  const c2 = expr.indexOf(",", c1 + 1);
  const kind = (c2 === -1 ? expr.slice(c1 + 1) : expr.slice(c1 + 1, c2)).trim();
  const rest = c2 === -1 ? "" : expr.slice(c2 + 1);
  const richBody = asRich && rest.includes("<");

  if (kind === "plural" || kind === "selectordinal") {
    const ord = kind === "selectordinal";
    if (richBody) {
      return { ...parseBranches(rest, true, ord, s => parseRichNodes(s, true), []), k: 1, ord, v };
    }
    const res: PluralNode<BranchDesc> = {
      ...parseBranches(rest, true, ord, s => compileBranchDesc(s, true), ""),
      k: 1,
      ord,
      v,
    };
    return asRich ? { expr: res, k: 6 } : res;
  }
  if (kind === "select") {
    if (richBody) {
      const p = parseBranches(rest, false, false, s => parseRichNodes(s, false), []);
      return { cases: p.cats as Record<string, RichNode[]>, k: 2, other: p.other, v };
    }
    const p = parseBranches(rest, false, false, s => compileBranchDesc(s, false), "");
    const res: SelectNode<BranchDesc> = {
      cases: p.cats as Record<string, BranchDesc>,
      k: 2,
      other: p.other,
      v,
    };
    return asRich ? { expr: res, k: 6 } : res;
  }
  let res: Expr = v;
  if (kind === "number") {
    const style = rest.trim();
    res = { k: 3, key: `n:${style}`, opts: parseNumberStyle(style) ?? null, style, v };
  } else if (kind === "date" || kind === "time") {
    const isTime = kind === "time";
    const style = rest.trim();
    const opts = style
      ? ((isTime ? TIME_PRESETS : DATE_PRESETS)[style] ?? {})
      : isTime
        ? TIME_PRESETS.medium
        : {};
    res = { k: 4, key: `${kind[0]}:${style}`, opts, style, v };
  }
  return asRich ? { expr: res, k: 6 } : res;
}

function execComplexExpr(
  e: ComplexExpr,
  values: TranslationValues,
  ctx: FormatContext,
  poundVal?: number,
): string {
  if (e.k === 5) {
    return poundVal === undefined ? "#" : formatNumberLocale(poundVal, ctx);
  }
  if (e.k === 1) {
    const [branch, adjusted] = pickPlural(e, values, ctx);
    return execBranchDesc(branch, adjusted, values, ctx);
  }
  if (e.k === 2) {
    const raw = values[e.v];
    const key = raw === undefined || raw === null ? "" : String(raw);
    return execBranchDesc(e.cases[key] ?? e.other, poundVal ?? 0, values, ctx);
  }
  if (e.k === 3) {
    const raw = values[e.v];
    const num = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(num)) {
      return raw === undefined || raw === null ? `{${e.v}}` : String(raw);
    }
    if (!e.style) {
      return formatNumberLocale(num, ctx);
    }
    const fmt = ctx.lc.numMap.get(e.key);
    if (fmt && !ctx.formats) {
      return fmt.format(num);
    }
    return getNumFmt(
      ctx.lc,
      ctx.locale,
      e.key,
      (e.opts === null ? ctx.formats?.number?.[e.style] : e.opts) ?? undefined,
    ).format(num);
  }
  const raw = values[e.v];
  if (raw === undefined || raw === null) {
    return `{${e.v}}`;
  }
  const d = raw instanceof Date ? raw : new Date(raw as string | number);
  const fmt = ctx.dtMap.get(e.key);
  if (fmt && !ctx.formats) {
    return fmt.format(d);
  }
  return getDtFmt(
    ctx.dtMap,
    ctx.locale,
    e.key,
    (e.style ? ctx.formats?.dateTime?.[e.style] : undefined) ?? e.opts,
    ctx.timeZone,
  ).format(d);
}

function compileDescInternal(raw: string, inPlural: boolean): TemplateDesc {
  const hasQuote = hasIcuQuote(raw, inPlural, false);
  const hasPluralHash = inPlural && raw.includes("#");
  if (!(raw.includes("{") || hasQuote || hasPluralHash)) {
    return raw;
  }
  const lits: string[] = [];
  const exprs: Expr[] = [];
  if (hasQuote || hasPluralHash) {
    const tail = scanIcu(raw, inPlural, false, (ch, idx, lit) => {
      if (ch === 35) {
        lits.push(lit);
        exprs.push(HASH_EXPR);
        return idx + 1;
      }
      if (ch !== 123) {
        return idx;
      }
      const close = findMatchingBrace(raw, idx, hasQuote);
      if (close === -1) {
        return idx;
      }
      lits.push(lit);
      exprs.push(parseExprCore(raw.slice(idx + 1, close), false) as Expr);
      return close + 1;
    });
    if (exprs.length === 0) {
      return tail;
    }
    lits.push(tail);
  } else {
    let cursor = 0;
    let open = raw.indexOf("{");
    while (open !== -1) {
      lits.push(raw.slice(cursor, open));
      const close = findMatchingBrace(raw, open, false);
      if (close === -1) {
        lits[lits.length - 1] += raw.slice(open);
        cursor = raw.length;
        break;
      }
      exprs.push(parseExprCore(raw.slice(open + 1, close), false) as Expr);
      cursor = close + 1;
      open = raw.indexOf("{", cursor);
    }
    lits.push(cursor < raw.length ? raw.slice(cursor) : "");
  }
  if (exprs.length === 0) {
    return lits[0];
  }
  if (exprs.length === 1) {
    const e0 = exprs[0];
    return typeof e0 === "string"
      ? { k: 1, l0: lits[0], l1: lits[1], raw, v: e0 }
      : { e: e0, k: 2, l0: lits[0], l1: lits[1], raw };
  }
  return { exprs, k: 3, lits, raw };
}

function compileDesc(raw: string): TemplateDesc {
  return compileDescInternal(raw, false);
}

function execDesc(
  d: TemplateDesc,
  values: TranslationValues | undefined,
  ctx: FormatContext,
  poundVal?: number,
): string {
  if (typeof d === "string") {
    return d;
  }
  if (d.k === 0) {
    return d.lit;
  }
  if (!values) {
    return d.raw;
  }
  if (d.k === 1) {
    const v = values[d.v];
    return d.l0 + (v === undefined || v === null ? `{${d.v}}` : String(v)) + d.l1;
  }
  if (d.k === 2) {
    const mid = execComplexExpr(d.e, values, ctx, poundVal);
    return d.l0 || d.l1 ? d.l0 + mid + d.l1 : mid;
  }
  let out = d.lits[0];
  for (let i = 0; i < d.exprs.length; i += 1) {
    const e = d.exprs[i];
    if (typeof e === "string") {
      const v = values[e];
      out += (v === undefined || v === null ? `{${e}}` : String(v)) + d.lits[i + 1];
    } else {
      out += execComplexExpr(e, values, ctx, poundVal) + d.lits[i + 1];
    }
  }
  return out;
}

function findClosingTag(raw: string, tag: string, fromIdx: number): number {
  const openTok = `<${tag}>`;
  const closeTok = `</${tag}>`;
  let depth = 1;
  let pos = fromIdx;
  while (pos < raw.length) {
    const nextClose = raw.indexOf(closeTok, pos);
    if (nextClose === -1) {
      return -1;
    }
    const nextOpen = raw.indexOf(openTok, pos);
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      pos = nextOpen + openTok.length;
    } else {
      depth -= 1;
      if (depth === 0) {
        return nextClose;
      }
      pos = nextClose + closeTok.length;
    }
  }
  return -1;
}

function parseRichNodes(raw: string, inPlural: boolean): RichNode[] {
  const nodes: RichNode[] = [];
  const hasQuote = hasIcuQuote(raw, inPlural, true);
  const tail = scanIcu(raw, inPlural, true, (ch, idx, lit) => {
    if (ch === 35) {
      if (lit) {
        nodes.push(lit);
      }
      nodes.push({ k: 7 });
      return idx + 1;
    }
    if (ch === 123) {
      const close = findMatchingBrace(raw, idx, hasQuote);
      if (close === -1) {
        return idx;
      }
      if (lit) {
        nodes.push(lit);
      }
      nodes.push(parseExprCore(raw.slice(idx + 1, close), true) as RichNode);
      return close + 1;
    }
    const gt = raw.indexOf(">", idx + 1);
    if (gt === -1) {
      return idx;
    }
    const tag = raw.slice(idx + 1, gt);
    if (!tag || tag.includes(" ") || tag.includes("/") || tag.includes("<")) {
      return idx;
    }
    const closeIdx = findClosingTag(raw, tag, gt + 1);
    if (closeIdx === -1) {
      return idx;
    }
    if (lit) {
      nodes.push(lit);
    }
    nodes.push({ children: parseRichNodes(raw.slice(gt + 1, closeIdx), inPlural), k: 5, tag });
    return closeIdx + tag.length + 3;
  });
  if (tail) {
    nodes.push(tail);
  }
  return nodes;
}

function compileRichDesc(raw: string): RichDesc {
  return raw.includes("<")
    ? { nodes: parseRichNodes(raw, false), plain: null, raw }
    : { nodes: null, plain: compileDesc(raw), raw };
}

function evalRichInto<TNode>(
  nodes: RichNode[],
  values: RichValues<TNode>,
  ctx: FormatContext,
  poundVal: number | null,
  wrapNode: RichNodeWrapper | undefined,
  keyCounter: { n: number },
  out: (string | TNode)[],
): void {
  const primitives = values as TranslationValues;
  const push = (val: string | TNode) => {
    const last = out.at(-1);
    if (typeof val === "string" && typeof last === "string") {
      out[out.length - 1] = last + val;
    } else if (val !== "") {
      out.push(val);
    }
  };

  for (const node of nodes) {
    if (typeof node === "string") {
      push(node);
    } else if (node.k === 6) {
      const e = node.expr;
      push(
        typeof e === "string"
          ? primitives[e] === undefined || primitives[e] === null
            ? `{${e}}`
            : String(primitives[e])
          : execComplexExpr(e, primitives, ctx),
      );
    } else if (node.k === 7) {
      push(poundVal === null ? "#" : formatNumberLocale(poundVal, ctx));
    } else if (node.k === 1) {
      const [branch, adjusted] = pickPlural(node, primitives, ctx);
      evalRichInto(branch, values, ctx, adjusted, wrapNode, keyCounter, out);
    } else if (node.k === 2) {
      const rawVal = primitives[node.v];
      const selKey = rawVal === undefined || rawVal === null ? "" : String(rawVal);
      evalRichInto(
        node.cases[selKey] ?? node.other,
        values,
        ctx,
        poundVal,
        wrapNode,
        keyCounter,
        out,
      );
    } else {
      const ch = node.children;
      let chunks: (string | TNode)[];
      if (ch.length === 1 && typeof ch[0] === "string") {
        chunks = [ch[0]];
      } else {
        chunks = [];
        evalRichInto(ch, values, ctx, poundVal, wrapNode, keyCounter, chunks);
        if (chunks.length === 0) {
          chunks.push("");
        }
      }
      const handler = values[node.tag];
      if (typeof handler !== "function") {
        push(`<${node.tag}>${chunks.join("")}</${node.tag}>`);
        continue;
      }
      const rendered = (handler as RichTagFn<TNode, string | TNode>)(chunks);
      if (typeof rendered === "string") {
        push(rendered);
      } else {
        const idx = keyCounter.n;
        keyCounter.n += 1;
        out.push(wrapNode ? (wrapNode(rendered, idx) as TNode) : rendered);
      }
    }
  }
}

function execRichDesc<TNode = unknown>(
  rd: RichDesc,
  values: RichValues<TNode> | undefined,
  ctx: FormatContext,
  wrapNode?: RichNodeWrapper,
): string | (string | TNode)[] {
  if (!values) {
    return rd.raw;
  }
  if (rd.nodes === null) {
    return execDesc(rd.plain as TemplateDesc, values as TranslationValues, ctx);
  }
  const out: (string | TNode)[] = [];
  evalRichInto(rd.nodes, values, ctx, null, wrapNode, { n: 0 }, out);
  return out.length === 0 ? "" : out.length === 1 && typeof out[0] === "string" ? out[0] : out;
}

export function formatMessage(
  template: string,
  locale: string,
  values?: TranslationValues,
  options?: { formats?: FormatsConfig; timeZone?: string },
): string {
  if (!(template.includes("{") || hasIcuQuote(template, false, false))) {
    return template;
  }
  return execDesc(
    compileDesc(template),
    values,
    makeFormatContext(locale, options?.formats, options?.timeZone),
  );
}

export function formatRichMessage<TNode = unknown>(
  template: string,
  locale: string,
  values?: RichValues<TNode>,
  wrapNode?: RichNodeWrapper,
  options?: { formats?: FormatsConfig; timeZone?: string },
): string | (string | TNode)[] {
  if (!values) {
    return template;
  }
  return execRichDesc(
    compileRichDesc(template),
    values,
    makeFormatContext(locale, options?.formats, options?.timeZone),
    wrapNode,
  );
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
      tFormats: undefined,
      tLocale: "",
      tPrefix: "",
      tTimeZone: undefined,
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
  ctx: FormatContext,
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
      entry = hasIcuQuote(val, false, false) ? prepareEscaped(val) : val;
      slots.set(key, entry);
    }
  }
  if (entry === undefined) {
    return prefix + key;
  }
  if (typeof entry !== "string") {
    return execDesc(entry, values, ctx);
  }
  if (values === undefined || !entry.includes("{")) {
    return entry;
  }
  const desc = compileDesc(entry);
  slots.set(key, desc);
  return execDesc(desc, values, ctx);
}

export function createTranslator<
  TMessages extends MessageDictionary = MessageDictionary,
  TNamespace extends NamespaceKey<TMessages> | undefined = undefined,
>(options: {
  formats?: FormatsConfig;
  locale: string;
  messages: TMessages;
  namespace?: TNamespace;
  timeZone?: string;
  wrapRichNode?: RichNodeWrapper;
}): TNamespace extends string
  ? TypedTranslator<MessageAt<TMessages, TNamespace>>
  : TypedTranslator<TMessages>;
export function createTranslator(options: {
  formats?: FormatsConfig;
  locale: string;
  messages: MessageDictionary;
  namespace?: string;
  timeZone?: string;
  wrapRichNode?: RichNodeWrapper;
}): Translator {
  const { formats, locale, messages, namespace, timeZone, wrapRichNode } = options;
  const resolved = namespace ? resolvePath(messages, namespace) : messages;
  const root =
    resolved && typeof resolved === "object" ? (resolved as MessageDictionary) : undefined;
  const prefix = namespace ? `${namespace}.` : "";
  const bucket = root ? getOrCreateBucket(root) : null;

  if (
    bucket?.t &&
    bucket.tLocale === locale &&
    bucket.tPrefix === prefix &&
    bucket.tWrap === wrapRichNode &&
    bucket.tTimeZone === timeZone &&
    bucket.tFormats === formats
  ) {
    return bucket.t;
  }

  const ctx = makeFormatContext(locale, formats, timeZone);
  const slots = bucket ? bucket.slots : new Map<string, TemplateDesc>();

  const t = ((key: string, values?: TranslationValues): string => {
    const entry = slots.get(key);
    if (typeof entry === "string") {
      if (values === undefined || !entry.includes("{")) {
        return entry;
      }
      const desc = compileDesc(entry);
      slots.set(key, desc);
      return execDesc(desc, values, ctx);
    }
    if (entry !== undefined) {
      return execDesc(entry, values, ctx);
    }
    return resolveSlotMiss(root, bucket, slots, prefix, ctx, key, values);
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
    return execRichDesc(rd, values, ctx, wrapRichNode);
  };

  t.rich = richImpl;
  t.markup = richImpl;
  t.raw = (key: string) => resolvePath(root, key);
  t.has = (key: string) => resolvePath(root, key) !== undefined;

  if (bucket && bucket.t === null) {
    bucket.t = t;
    bucket.tFormats = formats;
    bucket.tLocale = locale;
    bucket.tPrefix = prefix;
    bucket.tTimeZone = timeZone;
    bucket.tWrap = wrapRichNode;
  }

  return t;
}
