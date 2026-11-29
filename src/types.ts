export type MessageValue = string | MessageDictionary;

export interface MessageDictionary {
  [key: string]: MessageValue;
}

export type TranslationPrimitive = string | number | boolean | null | undefined;
export type TranslationValues = Record<string, TranslationPrimitive>;
export type RichTagFn<TNode = unknown> = (chunks: string[]) => TNode;
export type RichValues<TNode = unknown> = Record<string, TranslationPrimitive | RichTagFn<TNode>>;
export type RichNodeWrapper = (node: unknown, index: number) => unknown;

export interface Translator {
  has: (key: string) => boolean;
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
  raw: (key: MessageKey<T>) => unknown;
  rich: <TRichNode = TNode>(
    key: MessageKey<T>,
    values?: RichValues<TRichNode>,
  ) => string | (string | TRichNode)[];
  (key: MessageKey<T>, values?: TranslationValues): string;
}

export interface DateFormatter {
  dateTime: (date: Date, options?: { dateStyle?: "medium" | "long" }) => string;
  number: (value: number) => string;
}
