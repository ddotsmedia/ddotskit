import { Zip, ZipPassThrough } from "fflate";

export interface ZipEntry {
  name: string;
  content: Blob;
}

/** Images are already compressed, so entries are stored as they are. */
export async function writeZip(entries: readonly ZipEntry[], modified: Date): Promise<Blob> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let failure: Error | undefined;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    else parts.push(chunk as Uint8Array<ArrayBuffer>);
  });
  for (const { name, content } of entries) {
    const file = new ZipPassThrough(name);
    file.mtime = modified;
    zip.add(file);
    file.push(new Uint8Array(await content.arrayBuffer()), true);
    if (failure) throw failure;
  }
  zip.end();
  if (failure) throw failure;
  return new Blob(parts, { type: "application/zip" });
}

/** Lists names and sizes from the archive's own index, to confirm what was written. */
export async function listZip(archive: Blob): Promise<{ name: string; bytes: number }[]> {
  const endLength = 22;
  const end = new DataView(await archive.slice(-endLength).arrayBuffer());
  if (end.byteLength < endLength || end.getUint32(0, true) !== 0x06054b50) throw new Error("The archive has no index");
  const count = end.getUint16(10, true);
  const start = end.getUint32(16, true);
  const index = new DataView(await archive.slice(start, start + end.getUint32(12, true)).arrayBuffer());
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const entries = [];
  for (let at = 0, entry = 0; entry < count; entry++) {
    if (index.getUint32(at, true) !== 0x02014b50) throw new Error("The archive index is damaged");
    const nameLength = index.getUint16(at + 28, true);
    entries.push({ name: decoder.decode(new Uint8Array(index.buffer, at + 46, nameLength)), bytes: index.getUint32(at + 24, true) });
    at += 46 + nameLength + index.getUint16(at + 30, true) + index.getUint16(at + 32, true);
  }
  return entries;
}
