import { exifOrientation, type ImageType } from "./probe.ts";

/** What a picture tells about its origin, besides the picture itself. */
export interface Metadata {
  /** Degrees, north and east are positive. */
  place?: { latitude: number; longitude: number };
  taken?: string;
  camera?: string;
  lens?: string;
  serial?: string;
  software?: string;
  author?: string;
  copyright?: string;
  description?: string;
  /** Blocks of notes that were found, such as "Exif", with their size in bytes. */
  blocks: { name: NoteName; bytes: number }[];
}
export type NoteName = "exif" | "xmp" | "iptc" | "comment" | "text" | "unknown" | "trailing";

type Bytes = Uint8Array<ArrayBuffer>;
interface Part {
  bytes: Bytes;
  /** Undefined for parts that the picture needs. */
  note?: NoteName;
  /** Exif data without its label. */
  exif?: Bytes;
}

const ascii = (bytes: Uint8Array, at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length));

/** Cuts a file into the parts that make the picture and the notes around it. */
function partsOf(bytes: Bytes, type: ImageType): Part[] {
  return type === "image/jpeg" ? jpegParts(bytes) : type === "image/png" ? pngParts(bytes) : webpParts(bytes);
}

function jpegParts(bytes: Bytes): Part[] {
  const parts: Part[] = [{ bytes: bytes.subarray(0, 2) }];
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) throw new RangeError("A marker is missing");
    const marker = bytes[at + 1]!;
    if (marker === 0xff) {
      at++;
      continue;
    }
    if (marker === 0xda) break;
    const end = at + 2 + (bytes[at + 2]! << 8) + bytes[at + 3]!;
    if (end > bytes.length || end < at + 4) throw new RangeError("A part ends outside the file");
    const own = bytes.subarray(at, end);
    const label = ascii(own, 4, 32);
    if (marker === 0xfe) parts.push({ bytes: own, note: "comment" });
    else if (marker === 0xe1 && label.startsWith("Exif\0")) parts.push({ bytes: own, note: "exif", exif: own.subarray(10) });
    else if (marker === 0xe1) parts.push({ bytes: own, note: label.startsWith("http://ns.adobe.com/") ? "xmp" : "unknown" });
    else if (marker === 0xed) parts.push({ bytes: own, note: "iptc" });
    // The colour profile, the JFIF header and Adobe's colour mark change how the picture looks. Other blocks do not.
    else if (marker >= 0xe2 && marker <= 0xef && !(marker === 0xe2 && label.startsWith("ICC_PROFILE\0")) && marker !== 0xee) parts.push({ bytes: own, note: "unknown" });
    else parts.push({ bytes: own });
    at = end;
  }
  const end = endOfJpeg(bytes, at);
  parts.push({ bytes: bytes.subarray(at, end) });
  // Phones hide a second picture or a film here, with notes of its own.
  if (end < bytes.length) parts.push({ bytes: bytes.subarray(end), note: "trailing" });
  return parts;
}

/** The place after the end mark of the first picture, or the end of the file when the mark is missing. */
function endOfJpeg(bytes: Uint8Array, start: number): number {
  for (let at = start; at + 1 < bytes.length; ) {
    at = bytes.indexOf(0xff, at);
    if (at < 0 || at + 1 >= bytes.length) break;
    const marker = bytes[at + 1]!;
    if (marker === 0xd9) return at + 2;
    // Tables and scans carry their length. Other marks stand alone inside the picture data.
    at += marker === 0 || marker === 0xff || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8) ? (marker === 0xff ? 1 : 2) : 2 + (bytes[at + 2]! << 8) + (bytes[at + 3] ?? 0);
  }
  return bytes.length;
}

/** Optional parts that change how a picture looks, moves or prints. */
const pngLooks = ["tRNS", "cHRM", "gAMA", "iCCP", "sBIT", "sRGB", "cICP", "mDCV", "mDCv", "cLLI", "cLLi", "bKGD", "hIST", "pHYs", "sPLT", "acTL", "fcTL", "fdAT"];

function pngParts(bytes: Bytes): Part[] {
  const parts: Part[] = [{ bytes: bytes.subarray(0, 8) }];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 8;
  while (at + 12 <= bytes.length) {
    const end = at + 12 + view.getUint32(at);
    if (end > bytes.length) throw new RangeError("A part ends outside the file");
    const own = bytes.subarray(at, end);
    const name = ascii(bytes, at + 4, 4);
    if (name === "eXIf") parts.push({ bytes: own, note: "exif", exif: own.subarray(8, -4) });
    else if (name === "iTXt" && ascii(own, 8, 17) === "XML:com.adobe.xmp") parts.push({ bytes: own, note: "xmp" });
    else if (["tEXt", "zTXt", "iTXt"].includes(name)) parts.push({ bytes: own, note: "text" });
    // A small first letter marks a part that a picture can be shown without.
    else if (/^[a-z]/.test(name) && !pngLooks.includes(name)) parts.push({ bytes: own, note: "unknown" });
    else parts.push({ bytes: own });
    at = end;
    if (name === "IEND") break;
  }
  if (at < bytes.length) parts.push({ bytes: bytes.subarray(at), note: "trailing" });
  return parts;
}

function webpParts(bytes: Bytes): Part[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Part[] = [{ bytes: bytes.subarray(0, 12) }];
  const last = Math.min(bytes.length, 8 + view.getUint32(4, true));
  let at = 12;
  while (at + 8 <= last) {
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    if (at + 8 + size > bytes.length) throw new RangeError("A part ends outside the file");
    const own = bytes.subarray(at, end);
    const name = ascii(bytes, at, 4);
    if (name === "EXIF") {
      const content = own.subarray(8, 8 + size);
      parts.push({ bytes: own, note: "exif", exif: ascii(content, 0, 6) === "Exif\0\0" ? content.subarray(6) : content });
    } else if (name === "XMP ") parts.push({ bytes: own, note: "xmp" });
    else if (["VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF", "ICCP"].includes(name)) parts.push({ bytes: own });
    else parts.push({ bytes: own, note: "unknown" });
    at = end;
  }
  if (at < bytes.length) parts.push({ bytes: bytes.subarray(at), note: "trailing" });
  return parts;
}

/** Takes out every note and leaves the picture itself byte for byte as it was, so nothing loses quality. */
export function withoutMetadata(bytes: Bytes, type: ImageType): Blob {
  const parts = partsOf(bytes, type);
  const kept = parts.filter(({ note }) => !note).map(({ bytes: own }) => own);
  // Without this one number the picture would lie on its side.
  const turn = turnOf(parts);
  if (type === "image/jpeg" && turn > 1) kept.splice(1, 0, jpegTurn(turn));
  if (type === "image/png" && turn > 1) kept.splice(2, 0, pngChunk("eXIf", smallExif(turn)));
  if (type === "image/webp") {
    if (turn > 1) kept.push(webpChunk("EXIF", smallExif(turn)));
    const head = kept.findIndex((part) => ascii(part, 0, 4) === "VP8X");
    if (head > 0) {
      const own = kept[head]!.slice();
      own[8] = (own[8]! & ~0x0c) | (turn > 1 ? 0x08 : 0);
      kept[head] = own;
    }
    const start = kept[0]!.slice();
    new DataView(start.buffer).setUint32(4, kept.reduce((sum, { length }) => sum + length, 0) - 8, true);
    kept[0] = start;
  }
  const joined = new Uint8Array(kept.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of kept) {
    joined.set(part, at);
    at += part.length;
  }
  return new Blob([joined], { type });
}

function turnOf(parts: readonly Part[]): number {
  const exif = parts.find((part) => part.exif)?.exif;
  if (!exif) return 1;
  try {
    const turn = exifOrientation(new DataView(exif.buffer, exif.byteOffset, exif.byteLength), 0, exif.byteLength);
    return turn >= 1 && turn <= 8 ? turn : 1;
  } catch {
    return 1;
  }
}

/** An Exif block that holds the orientation and nothing else. */
const smallExif = (turn: number): Bytes => new Uint8Array([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0]);
const jpegTurn = (turn: number): Bytes => {
  const exif = smallExif(turn);
  return new Uint8Array([0xff, 0xe1, 0, exif.length + 8, 0x45, 0x78, 0x69, 0x66, 0, 0, ...exif]);
};
function pngChunk(name: string, content: Bytes): Bytes {
  const chunk = new Uint8Array(content.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, content.length);
  chunk.set([...name].map((sign) => sign.charCodeAt(0)), 4);
  chunk.set(content, 8);
  let crc = 0xffffffff;
  for (const byte of chunk.subarray(4, -4)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  view.setUint32(chunk.length - 4, (crc ^ 0xffffffff) >>> 0);
  return chunk;
}
function webpChunk(name: string, content: Bytes): Bytes {
  const chunk = new Uint8Array(8 + content.length + (content.length % 2));
  chunk.set([...name].map((sign) => sign.charCodeAt(0)));
  new DataView(chunk.buffer).setUint32(4, content.length, true);
  chunk.set(content, 8);
  return chunk;
}

export function readMetadata(bytes: Bytes, type: ImageType): Metadata {
  const parts = partsOf(bytes, type);
  // A turn alone tells nothing about the person, and a cleaned picture keeps it.
  const notes = parts.filter((part) => part.note && !(part.exif && isTurnOnly(part.exif)));
  const blocks = new Map<NoteName, number>();
  for (const { note, bytes: own } of notes) blocks.set(note!, (blocks.get(note!) ?? 0) + own.length);
  const exif = parts.find((part) => part.exif)?.exif;
  let facts = {};
  try {
    if (exif) facts = readExif(exif);
  } catch (error) {
    // Damaged notes can still be removed.
    if (!(error instanceof RangeError)) throw error;
  }
  return { ...facts, blocks: [...blocks].map(([name, size]) => ({ name, bytes: size })) };
}

const isTurnOnly = (exif: Bytes) => exif.length === smallExif(1).length && smallExif(exif[19]!).every((byte, at) => byte === exif[at]);

type Value = string | number[];
function readExif(exif: Bytes): Omit<Metadata, "blocks"> {
  const view = new DataView(exif.buffer, exif.byteOffset, exif.byteLength);
  const little = ascii(exif, 0, 2) === "II";
  const directory = (at: number): Map<number, Value> => {
    const values = new Map<number, Value>();
    if (at === 0 || at + 2 > exif.length) return values;
    const count = view.getUint16(at, little);
    for (let entry = at + 2; entry < at + 2 + count * 12 && entry + 12 <= exif.length; entry += 12) {
      const [kind, length] = [view.getUint16(entry + 2, little), view.getUint32(entry + 4, little)];
      const size = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 10: 8 }[kind];
      if (!size || length > 10_000) continue;
      const from = size * length <= 4 ? entry + 8 : view.getUint32(entry + 8, little);
      if (from + size * length > exif.length) continue;
      const own = exif.subarray(from, from + length);
      if (kind === 2) values.set(view.getUint16(entry, little), new TextDecoder().decode(own).split("\0")[0]!.trim());
      else if (kind !== 7) {
        const read = (index: number) => {
          const place = from + index * size;
          if (kind === 5) return view.getUint32(place, little) / view.getUint32(place + 4, little);
          if (kind === 10) return view.getInt32(place, little) / view.getInt32(place + 4, little);
          return kind === 3 ? view.getUint16(place, little) : kind === 4 ? view.getUint32(place, little) : view.getUint8(place);
        };
        values.set(view.getUint16(entry, little), Array.from({ length }, (_, index) => read(index)));
      }
    }
    return values;
  };
  const main = directory(view.getUint32(4, little));
  const inner = (tag: number) => {
    const pointer = main.get(tag);
    return directory(Array.isArray(pointer) ? pointer[0]! : 0);
  };
  const [photo, gps] = [inner(0x8769), inner(0x8825)];
  const text = (from: Map<number, Value>, tag: number) => {
    const value = from.get(tag);
    return typeof value === "string" && value !== "" ? value.slice(0, 200) : undefined;
  };
  const angle = (tag: number, sign: number, negative: string, most: number) => {
    const value = gps.get(tag);
    if (!Array.isArray(value) || value.length < 1) return undefined;
    const degrees = value[0]! + (value[1] || 0) / 60 + (value[2] || 0) / 3600;
    return degrees >= 0 && degrees <= most ? degrees * (text(gps, sign) === negative ? -1 : 1) : undefined;
  };
  const [latitude, longitude] = [angle(2, 1, "S", 90), angle(4, 3, "W", 180)];
  const [make, model] = [text(main, 0x010f), text(main, 0x0110)];
  // Many models repeat the maker's name.
  const camera = make && model && !model.toLowerCase().startsWith(make.toLowerCase().split(" ")[0]!) ? `${make} ${model}` : (model ?? make);
  const date = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d)/.exec(text(photo, 0x9003) ?? text(main, 0x0132) ?? "");
  const facts = {
    place: latitude !== undefined && longitude !== undefined && (latitude !== 0 || longitude !== 0) ? { latitude, longitude } : undefined,
    taken: date ? `${date[1]}-${date[2]}-${date[3]} ${date[4]}` : undefined,
    camera,
    lens: text(photo, 0xa434),
    serial: text(photo, 0xa431),
    software: text(main, 0x0131),
    author: text(main, 0x013b),
    copyright: text(main, 0x8298),
    description: text(main, 0x010e),
  };
  return Object.fromEntries(Object.entries(facts).filter(([, value]) => value !== undefined));
}
