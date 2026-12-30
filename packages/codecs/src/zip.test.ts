import { unzipSync } from "fflate";
import { expect, it } from "vitest";
import { listZip, writeZip } from "./zip.ts";

it("stores every entry with its exact bytes and name", async () => {
  const entries = [
    { name: "chair-480.webp", content: new Blob([new Uint8Array([1, 2, 3])]) },
    { name: "صورة-960.webp", content: new Blob([new Uint8Array(70_000).fill(7)]) },
    { name: "empty.txt", content: new Blob([]) },
  ];
  const archive = await writeZip(entries, new Date(2026, 11, 30));
  expect(await listZip(archive)).toEqual(entries.map(({ name, content }) => ({ name, bytes: content.size })));
  const read = unzipSync(new Uint8Array(await archive.arrayBuffer()));
  expect(read["صورة-960.webp"]).toEqual(new Uint8Array(70_000).fill(7));
});

it("refuses an archive that was cut short", async () => {
  const archive = await writeZip([{ name: "a", content: new Blob(["abc"]) }], new Date(2026, 11, 30));
  await expect(listZip(archive.slice(0, archive.size - 5))).rejects.toThrow();
});
