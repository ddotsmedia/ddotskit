import encodeWebp, { init as initWebp } from "@jsquash/webp/encode.js";
import type { ImageType } from "./probe.ts";

const context = (canvas: OffscreenCanvas) => {
  const drawing = canvas.getContext("2d", { alpha: true });
  if (!drawing) throw new Error("This browser cannot draw images in a worker");
  drawing.imageSmoothingEnabled = true;
  drawing.imageSmoothingQuality = "high";
  return drawing;
};

/** Shrinks by halves first, because one large step drops detail and leaves jagged edges. */
export function resize(source: ImageBitmap | OffscreenCanvas, width: number, height: number): OffscreenCanvas {
  let from = source;
  while (from.width / 2 >= width && from.height / 2 >= height && from.width / 2 > width) {
    const half = new OffscreenCanvas(Math.round(from.width / 2), Math.round(from.height / 2));
    context(half).drawImage(from, 0, 0, half.width, half.height);
    from = half;
  }
  const result = new OffscreenCanvas(width, height);
  context(result).drawImage(from, 0, 0, width, height);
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

export async function encode(canvas: OffscreenCanvas, { type, quality, loadWebpEncoder }: EncodeOptions): Promise<Blob> {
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
