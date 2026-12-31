import { encode, fillBackground, resize } from "@ddotskit/codecs/image";
import { probeImage, type ImageInfo } from "@ddotskit/codecs/probe";
import { listZip, writeZip } from "@ddotskit/codecs/zip";
import type { EncoderMessage, WorkerFailure, WorkerMessage, WorkerRequest } from "./protocol.ts";

class Refusal extends Error {
  readonly code: WorkerFailure;
  constructor(code: WorkerFailure) {
    super(code);
    this.code = code;
  }
}

const send = (message: WorkerMessage) => self.postMessage(message);
let giveEncoder: ((message: EncoderMessage) => void) | undefined;

function loadWebpEncoder(): Promise<WebAssembly.Module> {
  return new Promise((resolve, reject) => {
    giveEncoder = ({ code }) => (code ? resolve(WebAssembly.compile(code)) : reject(new Refusal("process")));
    send({ type: "need-webp-encoder" });
  });
}

async function probe(file: File): Promise<ImageInfo | undefined> {
  // Most headers are near the start, so a large file is only read in full when needed.
  const start = probeImage(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer()));
  return start ?? (file.size > 256 * 1024 ? probeImage(new Uint8Array(await file.arrayBuffer())) : undefined);
}

/** Reopens the finished file and compares it with the plan. */
async function verify(content: Blob, type: string, width: number, height: number): Promise<void> {
  const info = probeImage(new Uint8Array(await content.arrayBuffer()));
  if (info?.type !== type || info.width !== width || info.height !== height) throw new Refusal("verification");
  try {
    const reopened = await createImageBitmap(content);
    const matches = reopened.width === width && reopened.height === height;
    reopened.close();
    if (!matches) throw new Refusal("verification");
  } catch {
    throw new Refusal("verification");
  }
}

async function make({ file, format, quality, outputs }: Extract<WorkerRequest, { type: "make" }>): Promise<void> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Refusal("decode");
  });
  try {
    for (const { id, width, height } of outputs) {
      const canvas = resize(bitmap, width, height);
      if (format === "image/jpeg") fillBackground(canvas, "#ffffff");
      const content = await encode(canvas, { type: format, quality, loadWebpEncoder });
      // Frees the pixels now. Safari otherwise keeps canvas memory until garbage collection.
      canvas.width = canvas.height = 0;
      await verify(content, format, width, height);
      send({ type: "output", id, content });
    }
  } finally {
    bitmap.close();
  }
}

async function zip({ entries, modified }: Extract<WorkerRequest, { type: "zip" }>): Promise<Blob> {
  const archive = await writeZip(entries, modified);
  const listed = await listZip(archive);
  const matches = listed.length === entries.length && entries.every(({ name, content }, at) => listed[at]?.name === name && listed[at].bytes === content.size);
  if (!matches) throw new Refusal("export");
  return archive;
}

async function handle(request: WorkerRequest) {
  switch (request.type) {
    case "probe":
      return probe(request.file);
    case "make":
      await make(request);
      return undefined;
    case "zip":
      return zip(request);
  }
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest | EncoderMessage>) => {
  if (data.type === "webp-encoder") {
    giveEncoder?.(data);
    return;
  }
  try {
    send({ type: "done", value: await handle(data) });
  } catch (error) {
    // Only a code leaves the worker. Library messages can quote file contents.
    send({ type: "failed", code: error instanceof Refusal ? error.code : data.type === "zip" ? "export" : "process" });
  }
};
