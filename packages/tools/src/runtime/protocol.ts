import type { Facts, Inspection, Task } from "./workflow.ts";

export type WorkerRequest =
  | { type: "inspect"; file: File; inspection: Exclude<Inspection, "none">; maxEntries: number }
  | { type: "make"; file: File; tasks: { id: string; task: Task }[] }
  | { type: "zip"; entries: { name: string; content: Blob; modified?: number }[]; modified: Date; compress: boolean };

/** A finished file that was reopened and checked. */
export interface Result {
  content: Blob;
  width?: number;
  height?: number;
  /** Set when a file is correct but misses what the person asked for. */
  note?: "over-limit";
}

export type WorkerFailure = "decode" | "process" | "verification" | "export";
export type InspectFailure = "damaged" | "too-many-entries" | "too-large-format";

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
