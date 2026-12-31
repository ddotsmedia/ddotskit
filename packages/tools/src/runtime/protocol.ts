import type { Limits } from "@ddotskit/registry";
import type { DiffFacts, ValidationFacts } from "../data/task.ts";
import type { ComparisonFacts } from "../tables/task.ts";
import type { Facts, InspectOptions, Inspection, Task } from "./workflow.ts";

export interface Input {
  file: File;
  password?: string;
}

/** Texts that end up inside a finished file, in the person's language. */
export type Words = Readonly<Record<string, string>>;

export type WorkerRequest =
  | { type: "inspect"; input: Input; inspection: Exclude<Inspection, "none">; limits: Limits; options?: InspectOptions }
  | { type: "make"; inputs: Input[]; limits: Limits; words: Words; tasks: { id: string; task: Task }[] }
  | { type: "zip"; entries: { name: string; content: Blob; modified?: number }[]; modified: Date; compress: boolean };

/** A finished file that was reopened and checked. */
export interface Result {
  content: Blob;
  width?: number;
  height?: number;
  /** Set when a file is correct but misses what the person asked for. */
  note?: "over-limit";
  comparison?: ComparisonFacts;
  validation?: ValidationFacts;
  difference?: DiffFacts;
}

export type WorkerFailure = "decode" | "process" | "verification" | "export" | "long-text" | "too-many-cells";
export type InspectFailure = "damaged" | "too-many-entries" | "too-large-format" | "locked" | "protected" | "too-many-pages" | "too-many-cells";

export type WorkerMessage =
  | { type: "output"; id: string; result: Result }
  | { type: "output-failed"; id: string; code: WorkerFailure }
  /** Safari cannot write WebP, so the page fetches an encoder that the worker cannot fetch itself. */
  | { type: "need-webp-encoder" }
  | { type: "done"; value: Facts | InspectFailure | Blob | undefined }
  | { type: "failed"; code: WorkerFailure };

/**
 * Carries the encoder's file, not compiled code. WebKit can crash when several workers run
 * one shared compiled module, so each worker compiles its own.
 */
export type EncoderMessage = { type: "webp-encoder"; code: ArrayBuffer | undefined };
