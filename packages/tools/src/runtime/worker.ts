import { adjustPixels, type Adjustment } from "@ddotskit/codecs/adjust";
import { writeIco, readIco } from "@ddotskit/codecs/ico";
import { addMark, crop, encode, encodeWithin, fillBackground, placeIn, resize, turned as turnPicture } from "@ddotskit/codecs/image";
import { readMetadata, withoutMetadata } from "@ddotskit/codecs/metadata";
import { findPalette } from "@ddotskit/codecs/palette";
import { probeImage } from "@ddotskit/codecs/probe";
import { ArchiveError, extractEntry, readArchive, verifyZip, writeZip } from "@ddotskit/codecs/zip";
import { probeFile } from "./probe-file.ts";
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
      const image = await probeFile(file);
      return image ? { image } : "damaged";
    }
    case "notes": {
      const image = await probeFile(file);
      if (!image) return "damaged";
      try {
        return { image, notes: readMetadata(new Uint8Array(await file.arrayBuffer()), image.type) };
      } catch (error) {
        if (error instanceof RangeError) return "damaged";
        throw error;
      }
    }
    case "palette": {
      const image = await probeFile(file);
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
      const digest = await crypto.subtle.digest(options?.checksum ?? "SHA-256", await file.arrayBuffer());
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

async function makeImage(bitmap: ImageBitmap, { area, turned, adjusted, mark, width, height, format, quality, background, limit }: ImageTask): Promise<Result> {
  const part = area ? crop(bitmap, area) : turned && turnPicture(bitmap, turned);
  const canvas = part && part.width === width && part.height === height ? part : resize(part ?? bitmap, width, height);
  if (format === "image/jpeg") fillBackground(canvas, background);
  if (adjusted) adjust(canvas, adjusted);
  if (mark) addMark(canvas, mark);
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

/** Works in bands, because the pixels of a large photograph take several hundred megabytes at once. */
function adjust(canvas: OffscreenCanvas, adjustment: Adjustment): void {
  const drawing = canvas.getContext("2d")!;
  const band = Math.max(1, Math.floor(4_000_000 / canvas.width));
  for (let y = 0; y < canvas.height; y += band) {
    const pixels = drawing.getImageData(0, y, canvas.width, Math.min(band, canvas.height - y));
    adjustPixels(pixels.data, adjustment);
    drawing.putImageData(pixels, 0, y);
  }
}

async function cleaned(file: File, format: ImageTask["format"]): Promise<Result> {
  const content = withoutMetadata(new Uint8Array(await file.arrayBuffer()), format);
  const bytes = new Uint8Array(await content.arrayBuffer());
  const image = probeImage(bytes);
  if (image?.type !== format || readMetadata(bytes, format).blocks.length > 0) throw new Refusal("verification");
  const reopened = await createImageBitmap(content).catch(() => {
    throw new Refusal("verification");
  });
  // Browsers differ in whether they turn a PNG or WebP that carries a turn, so the sides may be the other way round.
  const [long, short] = [Math.max(reopened.width, reopened.height), Math.min(reopened.width, reopened.height)];
  reopened.close();
  if (long !== Math.max(image.width, image.height) || short !== Math.min(image.width, image.height)) throw new Refusal("verification");
  return { content, width: image.width, height: image.height };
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
      if (task.kind === "without-notes") {
        send({ type: "output", id, result: await cleaned(file, task.format) });
        continue;
      }
      if (task.kind === "part" || task.kind === "joined") {
        const [content, bytes] = task.kind === "part" ? [file.slice(task.from, task.to), task.to - task.from] : [new Blob(inputs.map((input) => input.file)), task.bytes];
        if (content.size !== bytes) throw new Refusal("verification");
        send({ type: "output", id, result: { content } });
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
