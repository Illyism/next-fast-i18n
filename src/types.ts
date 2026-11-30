export type MessageValue = string | MessageDictionary;

export interface MessageDictionary {
  [key: string]: MessageValue;
}

export type TranslationPrimitive = string | number | boolean | Date | null | undefined;
export type TranslationValues = Record<string, TranslationPrimitive>;
export type RichTagFn<TNode = unknown, TChunk = string> = (chunks: TChunk[]) => TNode;
export type RichValues<TNode = unknown, TChunk = string> = Record<
  string,
  TranslationPrimitive | RichTagFn<TNode, TChunk>
>;
export type RichNodeWrapper = (node: unknown, index: number) => unknown;

export interface FormatsConfig {
  dateTime?: Record<string, Intl.DateTimeFormatOptions>;
  list?: Record<string, Intl.ListFormatOptions>;
  number?: Record<string, Intl.NumberFormatOptions>;
}

export interface Translator {
  has: (key: string) => boolean;
  markup: <TNode = string>(key: string, values?: RichValues<TNode>) => string | (string | TNode)[];
  raw: (key: string) => unknown;
  rich: <TNode = unknown>(key: string, values?: RichValues<TNode>) => string | (string | TNode)[];
  (key: string, values?: TranslationValues): string;
}

type Join<K extends string, P extends string> = `${K}.${P}`;

// Bounded recursion depth prevents TypeScript 7 (tsgo) TS2589 on large nested dictionaries.
type NextDepth = [1, 2, 3, 4, 5, never];

export type NamespaceKey<T = MessageDictionary, D extends number = 0> = [D] extends [never]
  ? never
  : string extends keyof T
    ? string
    : {
        [K in keyof T & string]: T[K] extends Record<string, unknown>
          ? K | Join<K, NamespaceKey<T[K], NextDepth[D]>>
          : never;
      }[keyof T & string];

export type MessageKey<T = MessageDictionary, D extends number = 0> = [D] extends [never]
  ? never
  : string extends keyof T
    ? string
    : {
        [K in keyof T & string]: T[K] extends string
          ? K
          : T[K] extends Record<string, unknown>
            ? Join<K, MessageKey<T[K], NextDepth[D]>>
            : never;
      }[keyof T & string];

export type MessageAt<T, P extends string> = string extends keyof T
  ? MessageDictionary
  : string extends P
    ? MessageDictionary
    : P extends `${infer Head}.${infer Tail}`
      ? Head extends keyof T
        ? MessageAt<T[Head], Tail>
        : never
      : P extends keyof T
        ? T[P]
        : never;

export interface TypedTranslator<T = MessageDictionary, TNode = unknown> {
  has: (key: string) => boolean;
  markup: <TMarkupNode = string>(
    key: MessageKey<T>,
    values?: RichValues<TMarkupNode>,
  ) => string | (string | TMarkupNode)[];
  raw: (key: MessageKey<T>) => unknown;
  rich: <TRichNode = TNode>(
    key: MessageKey<T>,
    values?: RichValues<TRichNode, [unknown] extends [TNode] ? string : TNode>,
  ) => string | (string | TRichNode)[];
  (key: MessageKey<T>, values?: TranslationValues): string;
}

export interface RelativeTimeOptions {
  now?: Date | number;
  numeric?: Intl.RelativeTimeFormatNumeric;
  style?: Intl.RelativeTimeFormatStyle;
  unit?: Intl.RelativeTimeFormatUnit;
}

export interface LiteFormatter {
  dateTime: (date: Date | number, options?: { dateStyle?: "medium" | "long" }) => string;
  number: (value: number) => string;
}

export interface DateFormatter {
  dateTime: (date: Date | number, options?: Intl.DateTimeFormatOptions | string) => string;
  dateTimeRange: (
    start: Date | number,
    end: Date | number,
    options?: Intl.DateTimeFormatOptions | string,
  ) => string;
  list: (items: Iterable<string>, options?: Intl.ListFormatOptions | string) => string;
  number: (value: number, options?: Intl.NumberFormatOptions | string) => string;
  relativeTime: (
    dateOrValue: Date | number,
    nowOrOptions?: Date | number | RelativeTimeOptions,
  ) => string;
}

export type Formatter = DateFormatter;
