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
export type EncoderMessage = { type: "webp-encoder"; module: WebAssembly.Module | undefined };
