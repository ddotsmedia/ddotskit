import type { ImageType } from "./probe.ts";

/**
 * Removes the notes that a browser adds to pictures it writes. Safari adds an Exif block to every JPEG.
 * Colour profiles stay, because colours would change without them.
 */
export function withoutNotes(bytes: Uint8Array<ArrayBuffer>, type: ImageType): Blob {
  const kept = type === "image/jpeg" ? jpegParts(bytes) : type === "image/png" ? pngParts(bytes) : [bytes];
  // One piece, because Firefox recognises a picture by the first piece alone, and two bytes are too few.
  const joined = new Uint8Array(kept.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of kept) {
    joined.set(part, at);
    at += part.length;
  }
  return new Blob([joined], { type });
}

function jpegParts(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>[] {
  const parts = [bytes.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1]!;
    // The picture itself starts here.
    if (marker === 0xda) break;
    const end = at + 2 + (bytes[at + 2]! << 8) + bytes[at + 3]!;
    // APP1 holds Exif and XMP, APP13 holds IPTC and 0xFE is a comment.
    if (marker !== 0xe1 && marker !== 0xed && marker !== 0xfe) parts.push(bytes.subarray(at, end));
    at = end;
  }
  return [...parts, bytes.subarray(at)];
}

function pngParts(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>[] {
  const parts = [bytes.subarray(0, 8)];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 8;
  while (at + 12 <= bytes.length) {
    const end = at + 12 + view.getUint32(at);
    const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (!["eXIf", "tEXt", "zTXt", "iTXt", "tIME"].includes(name)) parts.push(bytes.subarray(at, end));
    at = end;
  }
  return parts;
}
