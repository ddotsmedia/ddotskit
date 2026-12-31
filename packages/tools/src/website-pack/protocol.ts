import type { ImageInfo } from "@ddotskit/codecs/probe";
import type { OutputType } from "./settings.ts";

export interface MakeSpec {
  id: string;
  width: number;
  height: number;
}

export type WorkerRequest =
  | { type: "probe"; file: File }
  | { type: "make"; file: File; format: OutputType; quality: number; outputs: MakeSpec[] }
  | { type: "zip"; entries: { name: string; content: Blob }[]; modified: Date };

export type WorkerMessage =
  | { type: "output"; id: string; content: Blob }
  /** Safari cannot write WebP, so the page fetches an encoder that the worker cannot fetch itself. */
  | { type: "need-webp-encoder" }
  | { type: "done"; value: ImageInfo | Blob | undefined }
  | { type: "failed"; code: WorkerFailure };

export type WorkerFailure = "decode" | "process" | "verification" | "export";
/**
 * Carries the encoder's file, not compiled code. WebKit can crash when several workers run
 * one shared compiled module, so each worker compiles its own.
 */
export type EncoderMessage = { type: "webp-encoder"; code: ArrayBuffer | undefined };
