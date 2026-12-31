import type { Delimiter } from "@ddotskit/codecs/csv";
import type { JsonKind, JsonProblem } from "@ddotskit/codecs/json";
import type { Draft, SchemaProblem } from "@ddotskit/codecs/json-schema";
import type { Cell } from "@ddotskit/codecs/table";

/** What happens to a list inside a record, because a table has no place for one. */
export const arrayPolicies = ["rows", "columns", "join", "text"] as const;
export type ArrayPolicy = (typeof arrayPolicies)[number];

export interface FlattenRule {
  /** Pointer to the list that holds the records. The first suitable list when null. */
  list: string | null;
  arrays: ArrayPolicy;
  joiner: string;
}

export interface DiffRule {
  /** Name of the key that identifies an item in a list. Items are matched by position when null. */
  key: string | null;
}

export type JsonTask = { kind: "json"; relaxed: boolean } & (
  | { make: "format"; indent: "" | "  " | "    " | "\t"; sortKeys: boolean }
  | { make: "validation"; draft: Draft | "auto" }
  | { make: "difference"; rule: DiffRule }
  | { make: "table"; rule: FlattenRule; delimiter: Delimiter; byteOrderMark: boolean; protectFormulas: boolean }
);

export interface JsonInspect {
  relaxed: boolean;
  /** Also tries the file as a schema. */
  schema?: Draft | "auto";
  /** Also prepares a preview of the table. */
  table?: FlattenRule;
}

export interface JsonFacts {
  error?: {
    code: JsonProblem;
    line: number;
    column: number;
    /** The lines around the error. */
    lines: { number: number; text: string }[];
    /** Characters before the error in the shown part of its line. */
    before: number;
  };
  /** The start of the text, for the preview. */
  start: string;
  lines: number;
  root?: JsonKind;
  repeated: { key: string; line: number }[];
  schema?: { likely: boolean; problem?: SchemaProblem; draft?: Draft };
  /** Lists that could become a table. */
  lists?: { pointer: string; count: number }[];
  table?: { names: string[]; rows: Cell[][]; total: number };
}

export interface ValidationFacts {
  valid: boolean;
  count: number;
  /** The first problems. The report has them all. */
  violations: { pointer: string; rule: string; expected: string; line: number; column: number }[];
}

export type DiffKind = "changed" | "type" | "onlyFirst" | "onlySecond";
export interface DiffFacts {
  counts: Record<DiffKind, number>;
  differences: Difference[];
}
export interface Difference {
  kind: DiffKind;
  path: string;
  /** Types and shortened values. Empty on the side where the path does not exist. */
  fromType: JsonKind | "";
  toType: JsonKind | "";
  from: string;
  to: string;
}
