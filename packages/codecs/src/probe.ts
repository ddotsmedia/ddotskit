export type ImageType = "image/jpeg" | "image/png" | "image/webp";

export interface ImageInfo {
  type: ImageType;
  /** Size as displayed, after any camera rotation is applied. */
  width: number;
  height: number;
  mayBeTransparent: boolean;
}

/** Reads type and size from the header alone, so limits apply before anything is decoded. */
export function probeImage(bytes: Uint8Array): ImageInfo | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    const info = probeJpeg(view) ?? probePng(view) ?? probeWebp(view);
    return info && info.width > 0 && info.height > 0 ? info : undefined;
  } catch (error) {
    // A header that points past the end of the data is damaged.
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}

const text = (view: DataView, at: number, length: number) =>
  Array.from({ length }, (_, index) => String.fromCharCode(view.getUint8(at + index))).join("");

function probeJpeg(view: DataView): ImageInfo | undefined {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return undefined;
  let turned = false;
  for (let at = 2; ; ) {
    if (view.getUint8(at) !== 0xff) return undefined;
    const marker = view.getUint8(at + 1);
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    // Pixel data or the end of the file came before any size.
    if (marker === 0xda || marker === 0xd9) return undefined;
    const length = view.getUint16(at + 2);
    if (length < 2) return undefined;
    if (marker === 0xe1 && text(view, at + 4, 6) === "Exif\0\0") turned = exifOrientation(view, at + 10, at + 2 + length) >= 5;
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) {
      const [height, width] = [view.getUint16(at + 5), view.getUint16(at + 7)];
      return { type: "image/jpeg", width: turned ? height : width, height: turned ? width : height, mayBeTransparent: false };
    }
    at += 2 + length;
  }
}

/** From 1 to 8, as cameras write it. 1 means that the picture is stored the way it is shown. */
export function exifOrientation(view: DataView, start: number, end: number): number {
  const little = text(view, start, 2) === "II";
  const directory = start + view.getUint32(start + 4, little);
  if (directory + 2 > end) return 1;
  const count = view.getUint16(directory, little);
  for (let entry = directory + 2; entry < directory + 2 + count * 12 && entry + 12 <= end; entry += 12) {
    if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little);
  }
  return 1;
}

function probePng(view: DataView): ImageInfo | undefined {
  if (view.byteLength < 33 || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a || text(view, 12, 4) !== "IHDR") return undefined;
  const colour = view.getUint8(25);
  let mayBeTransparent = colour === 4 || colour === 6;
  for (let at = 33; !mayBeTransparent && at + 8 <= view.byteLength; at += 12 + view.getUint32(at)) {
    const chunk = text(view, at + 4, 4);
    if (chunk === "IDAT" || chunk === "IEND") break;
    mayBeTransparent = chunk === "tRNS";
  }
  return { type: "image/png", width: view.getUint32(16), height: view.getUint32(20), mayBeTransparent };
}

function probeWebp(view: DataView): ImageInfo | undefined {
  if (view.byteLength < 30 || text(view, 0, 4) !== "RIFF" || text(view, 8, 4) !== "WEBP") return undefined;
  const kind = text(view, 12, 4);
  if (kind === "VP8X") {
    const size = (at: number) => 1 + view.getUint16(at, true) + (view.getUint8(at + 2) << 16);
    return { type: "image/webp", width: size(24), height: size(27), mayBeTransparent: (view.getUint8(20) & 0x10) !== 0 };
  }
  if (kind === "VP8L" && view.getUint8(20) === 0x2f) {
    const bits = view.getUint32(21, true);
    return { type: "image/webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, mayBeTransparent: ((bits >>> 28) & 1) === 1 };
  }
  if (kind === "VP8 " && view.getUint8(23) === 0x9d && view.getUint16(24) === 0x012a) {
    return { type: "image/webp", width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff, mayBeTransparent: false };
  }
  return undefined;
}
