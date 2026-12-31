import type { CsvOptions, Delimiter, Encoding } from "@ddotskit/codecs/csv";
import type { Cell } from "@ddotskit/codecs/table";

/** How to read a file. Workbooks ignore the encoding and delimiter, and text files ignore the sheet. */
export interface ReadOptions {
  encoding: Encoding | "auto";
  delimiter: Delimiter | "auto";
  /** The first sheet when left out. */
  sheet?: string;
}

/** Decides when two values count as the same. */
export interface Matching {
  header: boolean;
  ignoreCase: boolean;
  ignoreSpaces: boolean;
}

export interface UniqueRule extends Matching {
  /** Every column when empty. */
  columns: string[];
  keep: "first" | "last";
}

export interface CompareRule extends Matching {
  /** The first shared column when empty. */
  keys: string[];
}

export interface CleanRule {
  header: boolean;
  /** Takes out extra spaces and marks that nobody sees. */
  spaces: boolean;
  /** Writes ٣ and ۳ as 3. */
  digits: boolean;
  emptyRows: boolean;
  emptyColumns: boolean;
  letters: "keep" | "upper" | "lower" | "title";
  /** Where letters change. Every column when empty. */
  columns: string[];
}

export const measures = ["count", "sum", "average", "least", "most"] as const;
export interface SummaryRule {
  header: boolean;
  /** The first column when empty. */
  by: string[];
  /** The column with the amounts, or nothing when rows are only counted. */
  value: string;
  measures: (typeof measures)[number][];
}

/** What cleaning changes. */
export interface CleanFacts {
  cells: number;
  rows: number;
  columns: number;
}

export type TableTask = { kind: "table"; read: ReadOptions } & (
  | { make: "workbook"; header: boolean; numbers: boolean }
  | { make: "csv"; csv: CsvOptions }
  | { make: "unique"; rule: UniqueRule; keptRows: number[]; format: "xlsx" | "csv" }
  | { make: "joined"; others: ReadOptions[]; names: string[]; origin: boolean; header: boolean; numbers: boolean; format: "xlsx" | "csv" }
  | { make: "part"; column: string; value: string; header: boolean; numbers: boolean; format: "xlsx" | "csv" }
  | { make: "sheets"; column: string; header: boolean; numbers: boolean }
  | { make: "columns"; columns: string[]; header: boolean; numbers: boolean; format: "xlsx" | "csv" }
  | { make: "cleaned"; rule: CleanRule; numbers: boolean; format: "xlsx" | "csv" }
  | { make: "summary"; rule: SummaryRule; format: "xlsx" | "csv" }
  | { make: "comparison"; readSecond: ReadOptions; rule: CompareRule; names: [string, string] }
);

export interface SheetFacts {
  name: string;
  rows: number;
  width: number;
  /** The complete first row, which holds the headings. */
  first: Cell[];
  /** The first rows and columns, for the preview. */
  preview: Cell[][];
}

export interface RepeatedRow {
  /** From 0 within the sheet. */
  row: number;
  cells: Cell[];
}

export interface TableFacts {
  sheets: SheetFacts[];
  /** What was used to read a text file. */
  encoding?: Encoding;
  delimiter?: Delimiter;
  /** The values of one column, with how many rows hold each. */
  groups?: { missing: boolean; values: { value: string; rows: number }[] };
  /** Left out when a chosen column does not exist. */
  cleaning?: CleanFacts;
  /** The first rows of the summary, how many it has, and how many amounts could not be read. */
  summary?: { preview: Cell[][]; rows: number; skipped: number };
  /** Rows that appear more than once. The first row of each group is the one that stays. */
  repeated?: { count: number; groups: RepeatedRow[][]; missing: string[] };
}

export interface ComparisonFacts {
  unchanged: number;
  changed: number;
  onlyFirst: number;
  onlySecond: number;
  ambiguous: number;
  /** The first differences, for the page. The workbook has them all. */
  changes: { key: string; column: string; from: string; to: string; difference?: number }[];
  ambiguousKeys: { key: string; first: number; second: number }[];
}
