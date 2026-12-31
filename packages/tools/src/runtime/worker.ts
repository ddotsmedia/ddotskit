import { crop, encode, encodeWithin, fillBackground, resize } from "@ddotskit/codecs/image";
import { probeImage, type ImageInfo } from "@ddotskit/codecs/probe";
import { ArchiveError, extractEntry, readArchive, verifyZip, writeZip } from "@ddotskit/codecs/zip";
import type { EncoderMessage, InspectFailure, Result, WorkerRequest } from "./protocol.ts";
import { Refusal, send, serve } from "./serve.ts";
import type { Facts, Task } from "./workflow.ts";

type ImageTask = Extract<Task, { kind: "image" }>;

let giveEncoder: ((message: EncoderMessage) => void) | undefined;

function loadWebpEncoder(): Promise<WebAssembly.Module> {
  return new Promise((resolve, reject) => {
    giveEncoder = ({ code }) => (code ? resolve(WebAssembly.compile(code)) : reject(new Refusal("process")));
    send({ type: "need-webp-encoder" });
  });
}

async function inspect({ input: { file }, inspection, limits }: Extract<WorkerRequest, { type: "inspect" }>): Promise<Facts | InspectFailure> {
  switch (inspection) {
    case "image": {
      const image = await probe(file);
      return image ? { image } : "damaged";
    }
    case "content": {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      return { fingerprint: Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("") };
    }
    case "archive":
      try {
        return { entries: await readArchive(file, limits.maxEntries ?? 0) };
      } catch (error) {
        if (error instanceof ArchiveError) return error.code;
        throw error;
      }
    default:
      throw new Refusal("process");
  }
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

async function makeImage(bitmap: ImageBitmap, { area, width, height, format, quality, background, limit }: ImageTask): Promise<Result> {
  const part = area && crop(bitmap, area);
  const canvas = part && part.width === width && part.height === height ? part : resize(part ?? bitmap, width, height);
  if (format === "image/jpeg") fillBackground(canvas, background);
  let result: Result;
  if (limit) {
    const { fits, ...limited } = await encodeWithin(canvas, { type: format, loadWebpEncoder, ...limit });
    result = { ...limited, ...(!fits && { note: "over-limit" as const }) };
  } else {
    result = { content: await encode(canvas, { type: format, quality, loadWebpEncoder }), width, height };
  }
  // Frees the pixels now. Safari otherwise keeps canvas memory until garbage collection.
  for (const used of [canvas, part]) if (used) used.width = used.height = 0;
  await verify(result.content, format, result.width!, result.height!);
  return result;
}

async function make({ inputs, tasks }: Extract<WorkerRequest, { type: "make" }>): Promise<void> {
  const { file } = inputs[0]!;
  // Decoded once, however many outputs need it.
  let bitmap: ImageBitmap | undefined;
  try {
    for (const { id, task } of tasks) {
      if (task.kind === "image") {
        bitmap ??= await createImageBitmap(file).catch(() => {
          throw new Refusal("decode");
        });
        send({ type: "output", id, result: await makeImage(bitmap, task) });
        continue;
      }
      if (task.kind !== "entry") throw new Refusal("process");
      // One damaged entry says nothing about the others in the archive.
      try {
        send({ type: "output", id, result: { content: await extractEntry(file, task.entry) } });
      } catch {
        send({ type: "output-failed", id, code: "decode" });
      }
    }
  } finally {
    bitmap?.close();
  }
}

async function zip({ entries, modified, compress }: Extract<WorkerRequest, { type: "zip" }>): Promise<Blob> {
  const archive = await writeZip(entries, { modified, compress });
  if (!(await verifyZip(archive, entries))) throw new Refusal("export");
  return archive;
}

serve({ inspect, make, zip }, (message) => giveEncoder?.(message));
