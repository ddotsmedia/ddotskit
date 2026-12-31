import { Inflate, Zip, ZipDeflate, ZipPassThrough } from "fflate";

export interface ZipEntry {
  name: string;
  content: Blob;
  modified?: number;
}

export interface ZipOptions {
  /** Used for entries without a time of their own. */
  modified: Date;
  compress: boolean;
}

const chunkSize = 4 * 1024 * 1024;

// The ZIP format can only store years from 1980 to 2107.
const storable = (time: Date) => new Date(Math.min(Math.max(time.getTime(), new Date(1980, 0, 2).getTime()), new Date(2099, 0, 1).getTime()));

export async function writeZip(entries: readonly ZipEntry[], { modified, compress }: ZipOptions): Promise<Blob> {
  const finished: Blob[] = [];
  let parts: Uint8Array<ArrayBuffer>[] = [];
  let failure: Error | undefined;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    else parts.push(chunk as Uint8Array<ArrayBuffer>);
  });
  for (const { name, content, modified: ownTime } of entries) {
    const file = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
    file.mtime = storable(ownTime === undefined ? modified : new Date(ownTime));
    zip.add(file);
    for (let at = 0; at === 0 || at < content.size; at += chunkSize) {
      const chunk = new Uint8Array(await content.slice(at, at + chunkSize).arrayBuffer());
      file.push(chunk, at + chunkSize >= content.size);
      if (failure) throw failure;
    }
    // The browser may move a blob out of memory, which it cannot do with arrays.
    finished.push(new Blob(parts));
    parts = [];
  }
  zip.end();
  if (failure) throw failure;
  return new Blob([...finished, ...parts], { type: "application/zip" });
}

export interface ArchiveEntry {
  /** The name exactly as stored. It may be unsafe. */
  name: string;
  bytes: number;
  packedBytes: number;
  modified: number;
  crc: number;
  method: number;
  start: number;
  problem?: "encrypted" | "link" | "method";
}

export type ArchiveProblem = "damaged" | "too-many-entries" | "too-large-format";

export class ArchiveError extends Error {
  readonly code: ArchiveProblem;
  constructor(code: ArchiveProblem) {
    super(code);
    this.code = code;
  }
}

const readView = async (content: Blob, start: number, end: number) => new DataView(await content.slice(start, end).arrayBuffer());

/** Reads the archive's index only. Nothing is expanded. */
export async function readArchive(archive: Blob, maxEntries: number): Promise<ArchiveEntry[]> {
  try {
    return await readIndex(archive, maxEntries);
  } catch (error) {
    // An index that points past its own end is damaged.
    throw error instanceof RangeError ? new ArchiveError("damaged") : error;
  }
}

async function readIndex(archive: Blob, maxEntries: number): Promise<ArchiveEntry[]> {
  const endLength = 22;
  const maxComment = 65_535;
  const tailStart = Math.max(0, archive.size - endLength - maxComment);
  const tail = await readView(archive, tailStart, archive.size);
  let end = tail.byteLength - endLength;
  while (end >= 0 && !(tail.getUint32(end, true) === 0x06054b50 && end + endLength + tail.getUint16(end + 20, true) === tail.byteLength)) end--;
  if (end < 0) throw new ArchiveError("damaged");
  const count = tail.getUint16(end + 10, true);
  const length = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  if (count === 0xffff || start === 0xffffffff) throw new ArchiveError("too-large-format");
  if (count > maxEntries) throw new ArchiveError("too-many-entries");
  if (start + length > tailStart + end) throw new ArchiveError("damaged");

  const index = await readView(archive, start, start + length);
  const entries: ArchiveEntry[] = [];
  for (let at = 0, number = 0; number < count; number++) {
    if (index.getUint32(at, true) !== 0x02014b50) throw new ArchiveError("damaged");
    const flags = index.getUint16(at + 8, true);
    const method = index.getUint16(at + 10, true);
    const [date, time] = [index.getUint16(at + 14, true), index.getUint16(at + 12, true)];
    const nameLength = index.getUint16(at + 28, true);
    if (at + 46 + nameLength > index.byteLength) throw new ArchiveError("damaged");
    const name = decodeName(new Uint8Array(index.buffer, at + 46, nameLength));
    const isLink = index.getUint8(at + 5) === 3 && index.getUint16(at + 40, true) >>> 12 === 0xa;
    const problem = (flags & 1) !== 0 ? "encrypted" : isLink ? "link" : method !== 0 && method !== 8 ? "method" : undefined;
    entries.push({
      name,
      crc: index.getUint32(at + 16, true),
      packedBytes: index.getUint32(at + 20, true),
      bytes: index.getUint32(at + 24, true),
      modified: new Date((date >> 9) + 1980, ((date >> 5) & 15) - 1, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2).getTime(),
      method,
      start: index.getUint32(at + 42, true),
      ...(problem && { problem }),
    });
    at += 46 + nameLength + index.getUint16(at + 30, true) + index.getUint16(at + 32, true);
  }
  return entries;
}

function decodeName(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Old tools store names in a local encoding without saying which one.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Expands one entry. Stops as soon as it grows past the size the archive declared. */
export async function extractEntry(archive: Blob, entry: ArchiveEntry): Promise<Blob> {
  const header = await readView(archive, entry.start, entry.start + 30);
  if (header.byteLength < 30 || header.getUint32(0, true) !== 0x04034b50) throw new ArchiveError("damaged");
  const start = entry.start + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const packed = archive.slice(start, start + entry.packedBytes);
  if (packed.size !== entry.packedBytes) throw new ArchiveError("damaged");

  const parts: Blob[] = [];
  let bytes = 0;
  let crc = 0xffffffff;
  const keep = (chunk: Uint8Array) => {
    bytes += chunk.length;
    if (bytes > entry.bytes) throw new ArchiveError("damaged");
    crc = updateCrc(crc, chunk);
    if (chunk.length > 0) parts.push(new Blob([chunk as Uint8Array<ArrayBuffer>]));
  };
  const inflate = entry.method === 8 ? new Inflate(keep) : undefined;
  // Small steps keep a crafted entry from expanding far beyond its declared size at once.
  const step = inflate ? 64 * 1024 : chunkSize;
  try {
    for (let at = 0; at < packed.size; at += step) {
      const chunk = new Uint8Array(await packed.slice(at, at + step).arrayBuffer());
      if (inflate) inflate.push(chunk, at + step >= packed.size);
      else keep(chunk);
    }
  } catch {
    throw new ArchiveError("damaged");
  }
  if (bytes !== entry.bytes || (crc ^ 0xffffffff) >>> 0 !== entry.crc) throw new ArchiveError("damaged");
  return new Blob(parts);
}

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

function updateCrc(crc: number, bytes: Uint8Array): number {
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255]! ^ (crc >>> 8);
  return crc;
}

/** Reopens a finished archive and confirms every name, size and checksum. */
export async function verifyZip(archive: Blob, entries: readonly ZipEntry[]): Promise<boolean> {
  try {
    const listed = await readArchive(archive, entries.length);
    if (listed.length !== entries.length) return false;
    for (const [at, entry] of listed.entries()) {
      const { name, content } = entries[at]!;
      if (entry.name !== name || entry.bytes !== content.size) return false;
      // The checksum was written from the original bytes, so a match confirms the stored ones.
      await extractEntry(archive, entry);
    }
    return true;
  } catch {
    return false;
  }
}
