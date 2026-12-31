import { strToU8, unzipSync, zipSync } from "fflate";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { extractEntry, readArchive, verifyZip, writeZip, type ArchiveEntry } from "./zip.ts";

const modified = new Date(2026, 11, 30);
const asBlob = (bytes: Uint8Array) => new Blob([bytes as Uint8Array<ArrayBuffer>]);
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

describe.each([true, false])("writeZip, compress: %s", (compress) => {
  const entries = [
    { name: "chair-480.webp", content: new Blob([new Uint8Array([1, 2, 3])]) },
    { name: "صورة-960.webp", content: new Blob([new Uint8Array(5_000_000).fill(7)]) },
    { name: "folder/empty.txt", content: new Blob([]), modified: 0 },
  ];

  it("stores every entry with its exact bytes and name", async () => {
    const archive = await writeZip(entries, { modified, compress });
    expect(await verifyZip(archive, entries)).toBe(true);
    const read = unzipSync(await bytesOf(archive));
    expect(Object.keys(read)).toEqual(entries.map(({ name }) => name));
    // Compares the bytes directly. toEqual visits five million items one by one, which takes seconds on a busy machine.
    expect(Buffer.compare(read["صورة-960.webp"]!, new Uint8Array(5_000_000).fill(7))).toBe(0);
    if (compress) expect(archive.size).toBeLessThan(100_000);
  });

  it("notices a changed byte", async () => {
    const bytes = await bytesOf(await writeZip(entries, { modified, compress }));
    bytes[45]! ^= 1;
    expect(await verifyZip(asBlob(bytes), entries)).toBe(false);
  });
});

describe("readArchive", () => {
  const archive = zipSync({ "a.txt": strToU8("hello ".repeat(1000)), "b/c.txt": [strToU8("stored"), { level: 0 }] });
  const read = (bytes: Uint8Array, limit = 10) => readArchive(asBlob(bytes), limit);

  it("lists and extracts entries written by another library", async () => {
    const entries = await read(archive);
    expect(entries.map(({ name, bytes }) => [name, bytes])).toEqual([["a.txt", 6000], ["b/c.txt", 6]]);
    expect(await (await extractEntry(asBlob(archive), entries[0]!)).text()).toBe("hello ".repeat(1000));
    expect(await (await extractEntry(asBlob(archive), entries[1]!)).text()).toBe("stored");
  });

  it("refuses too many entries before reading them", () => expect(read(archive, 1)).rejects.toMatchObject({ code: "too-many-entries" }));

  it("refuses files that are not archives", async () => {
    for (const bytes of [new Uint8Array(), strToU8("not a zip"), archive.slice(0, -4)]) await expect(read(bytes)).rejects.toMatchObject({ code: "damaged" });
  });

  it("stops an entry that grows past its declared size", async () => {
    const bomb = asBlob(zipSync({ "zeros.bin": new Uint8Array(20_000_000) }));
    const [entry] = await readArchive(bomb, 10);
    await expect(extractEntry(bomb, { ...entry!, bytes: 1000 })).rejects.toMatchObject({ code: "damaged" });
  });

  it("marks encrypted entries", async () => {
    const bytes = archive.slice();
    const view = new DataView(bytes.buffer);
    for (let at = 0; at < bytes.length - 4; at++) if (view.getUint32(at, true) === 0x02014b50) bytes[at + 8]! |= 1;
    expect((await read(bytes)).map(({ problem }) => problem)).toEqual(["encrypted", "encrypted"]);
  });

  it("fails cleanly on random changes", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.tuple(fc.nat(archive.length - 1), fc.nat(255)), { minLength: 1, maxLength: 6 }), async (changes) => {
        const bytes = archive.slice();
        for (const [at, value] of changes) bytes[at] = value;
        let entries: ArchiveEntry[];
        try {
          entries = await read(bytes);
        } catch (error) {
          expect(error).toMatchObject({ code: expect.any(String) });
          return;
        }
        for (const entry of entries) await extractEntry(asBlob(bytes), entry).catch((error: unknown) => expect(error).toMatchObject({ code: "damaged" }));
      }),
      { numRuns: 500 },
    );
  });
});
