import encodeWebp, { init as initWebp } from "@jsquash/webp/encode.js";
import { drawMark, type Mark } from "./mark.ts";
import type { ImageType } from "./probe.ts";
import { withoutNotes } from "./strip.ts";

const context = (canvas: OffscreenCanvas) => {
  const drawing = canvas.getContext("2d", { alpha: true });
  if (!drawing) throw new Error("This browser cannot draw images in a worker");
  drawing.imageSmoothingEnabled = true;
  drawing.imageSmoothingQuality = "high";
  return drawing;
};

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Copies part of a picture at its own size. */
export function crop(source: ImageBitmap, { x, y, width, height }: Area): OffscreenCanvas {
  const result = new OffscreenCanvas(width, height);
  context(result).drawImage(source, x, y, width, height, 0, 0, width, height);
  return result;
}

export interface Turning {
  /** Clockwise, in quarter turns of 90 degrees. */
  turn: number;
  /** Mirrors the turned picture from left to right. */
  flipX: boolean;
  /** Mirrors the turned picture from top to bottom. */
  flipY: boolean;
}

/** Turns first and mirrors second, as the person sees it. Every pixel is kept. */
export function turned(source: ImageBitmap, { turn, flipX, flipY }: Turning): OffscreenCanvas {
  const onSide = turn % 180 !== 0;
  const result = new OffscreenCanvas(onSide ? source.height : source.width, onSide ? source.width : source.height);
  const drawing = context(result);
  drawing.imageSmoothingEnabled = false;
  drawing.translate(result.width / 2, result.height / 2);
  drawing.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  drawing.rotate((turn * Math.PI) / 180);
  drawing.drawImage(source, -source.width / 2, -source.height / 2);
  return result;
}

export function addMark(canvas: OffscreenCanvas, mark: Mark): void {
  drawMark(context(canvas), canvas.width, canvas.height, mark);
}

/** Shrinks by halves first, because one large step drops detail and leaves jagged edges. */
export function resize(source: ImageBitmap | OffscreenCanvas, width: number, height: number): OffscreenCanvas {
  let from = source;
  while (from.width / 2 >= width && from.height / 2 >= height) {
    const half = new OffscreenCanvas(Math.round(from.width / 2), Math.round(from.height / 2));
    context(half).drawImage(from, 0, 0, half.width, half.height);
    from = half;
  }
  const result = new OffscreenCanvas(width, height);
  context(result).drawImage(from, 0, 0, width, height);
  return result;
}

/** Fits a picture inside a square with equal space around it. The rest stays see-through. */
export function placeIn(source: ImageBitmap, size: number, padding: number): OffscreenCanvas {
  const room = Math.max(1, size - 2 * padding);
  const scale = room / Math.max(source.width, source.height);
  const fitted = resize(source, Math.max(1, Math.round(source.width * scale)), Math.max(1, Math.round(source.height * scale)));
  const result = new OffscreenCanvas(size, size);
  context(result).drawImage(fitted, Math.round((size - fitted.width) / 2), Math.round((size - fitted.height) / 2));
  return result;
}

export function fillBackground(canvas: OffscreenCanvas, colour: string): void {
  const drawing = context(canvas);
  drawing.globalCompositeOperation = "destination-over";
  drawing.fillStyle = colour;
  drawing.fillRect(0, 0, canvas.width, canvas.height);
}

export interface EncodeOptions {
  type: ImageType;
  /** From 1 to 100. Ignored for PNG, which is lossless. */
  quality: number;
  /** Called only when the browser cannot write WebP itself, as in Safari. */
  loadWebpEncoder: () => Promise<WebAssembly.Module>;
}

let webpReady: Promise<unknown> | undefined;

/** The result holds the picture and its colour profile, and nothing else. */
export async function encode(canvas: OffscreenCanvas, options: EncodeOptions): Promise<Blob> {
  const blob = await encodeWithNotes(canvas, options);
  return withoutNotes(new Uint8Array(await blob.arrayBuffer()), options.type);
}

async function encodeWithNotes(canvas: OffscreenCanvas, { type, quality, loadWebpEncoder }: EncodeOptions): Promise<Blob> {
  if (!webpReady) {
    const blob = await canvas.convertToBlob({ type, quality: quality / 100 });
    // Browsers silently return PNG for a type they cannot write.
    if (blob.type === type) return blob;
    if (type !== "image/webp") throw new Error(`This browser cannot write ${type}`);
  } else if (type !== "image/webp") {
    return canvas.convertToBlob({ type, quality: quality / 100 });
  }
  webpReady ??= loadWebpEncoder().then((module) => initWebp(module));
  try {
    await webpReady;
  } catch (error) {
    webpReady = undefined;
    throw error;
  }
  const pixels = context(canvas).getImageData(0, 0, canvas.width, canvas.height);
  return new Blob([await encodeWebp(pixels, { quality })], { type });
}

export interface LimitOptions extends Omit<EncodeOptions, "quality"> {
  maxBytes: number;
  /** Makes the picture smaller when lower quality alone is not enough. */
  mayShrink: boolean;
}

export interface LimitedImage {
  content: Blob;
  width: number;
  height: number;
  fits: boolean;
}

const bestQuality = 95;
/** Below this a picture falls apart, so a smaller picture is the better choice when it is allowed. */
const usefulQuality = 45;

/** Finds the best quality that fits. Returns the smallest attempt, marked as too large, when nothing does. */
export async function encodeWithin(source: OffscreenCanvas, { maxBytes, mayShrink, ...options }: LimitOptions): Promise<LimitedImage> {
  let canvas = source;
  for (;;) {
    let low = mayShrink ? usefulQuality : 1;
    let high = bestQuality;
    let best: Blob | undefined;
    let smallest = await encode(canvas, { ...options, quality: low });
    if (smallest.size <= maxBytes) best = smallest;
    while (best && low < high) {
      const quality = Math.ceil((low + high) / 2);
      const attempt = await encode(canvas, { ...options, quality });
      if (attempt.size <= maxBytes) {
        best = attempt;
        low = quality;
      } else {
        high = quality - 1;
      }
    }
    if (best) return { content: best, width: canvas.width, height: canvas.height, fits: true };
    const scale = Math.min(0.9, Math.sqrt(maxBytes / smallest.size));
    const [width, height] = [Math.round(canvas.width * scale), Math.round(canvas.height * scale)];
    if (!mayShrink || width < 16 || height < 16) {
      if (mayShrink) smallest = await encode(canvas, { ...options, quality: 1 });
      return { content: smallest, width: canvas.width, height: canvas.height, fits: smallest.size <= maxBytes };
    }
    // Always starts from the first canvas, so repeated shrinking does not blur the picture.
    canvas = resize(source, width, height);
  }
}
