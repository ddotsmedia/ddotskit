import { writeIco, readIco } from "@ddotskit/codecs/ico";
import { crop, encode, encodeWithin, fillBackground, placeIn, resize } from "@ddotskit/codecs/image";
import { findPalette } from "@ddotskit/codecs/palette";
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

async function inspect({ input: { file }, inspection, limits, options }: Extract<WorkerRequest, { type: "inspect" }>): Promise<Facts | InspectFailure> {
  switch (inspection) {
    case "image": {
      const image = await probe(file);
      return image ? { image } : "damaged";
    }
    case "palette": {
      const image = await probe(file);
      if (!image) return "damaged";
      if (limits.maxPixelsPerFile !== undefined && image.width * image.height > limits.maxPixelsPerFile) return { image };
      const bitmap = await createImageBitmap(file).catch(() => undefined);
      if (!bitmap) return "damaged";
      const scale = Math.min(1, 400 / Math.max(bitmap.width, bitmap.height));
      const [width, height] = [Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale))];
      const context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
      // Takes pixels as they are. Smoothing would mix neighbours into colours that the picture does not contain.
      context.imageSmoothingEnabled = false;
      context.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      return { image, palette: findPalette(context.getImageData(0, 0, width, height).data, options?.palette?.count ?? 6) };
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

async function makeIcon(bitmap: ImageBitmap, { sizes, padding, fill, format }: Extract<Task, { kind: "icon" }>): Promise<Result> {
  const pictures = [];
  for (const size of sizes) {
    const canvas = placeIn(bitmap, size, Math.round((size * padding) / 100));
    if (fill !== null) fillBackground(canvas, fill);
    const png = await encode(canvas, { type: "image/png", quality: 100, loadWebpEncoder });
    await verify(png, "image/png", size, size);
    pictures.push({ size, png });
  }
  const [only] = pictures;
  if (format === "image/png") return { content: only!.png, width: only!.size, height: only!.size };
  const content = await writeIco(pictures);
  const reopened = await readIco(content);
  if (reopened.length !== sizes.length) throw new Refusal("verification");
  for (const { size, png } of reopened) await verify(png, "image/png", size, size);
  return { content };
}

async function make({ inputs, tasks }: Extract<WorkerRequest, { type: "make" }>): Promise<void> {
  const { file } = inputs[0]!;
  // Decoded once, however many outputs need it.
  let bitmap: ImageBitmap | undefined;
  try {
    for (const { id, task } of tasks) {
      if (task.kind === "text") {
        send({ type: "output", id, result: { content: new Blob([task.text], { type: task.type }) } });
        continue;
      }
      if (task.kind === "image" || task.kind === "icon") {
        bitmap ??= await createImageBitmap(file).catch(() => {
          throw new Refusal("decode");
        });
        send({ type: "output", id, result: await (task.kind === "icon" ? makeIcon(bitmap, task) : makeImage(bitmap, task)) });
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
