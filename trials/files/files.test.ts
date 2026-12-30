import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { degrees, PDFDocument } from "@cantoo/pdf-lib";
import readExcelFile from "read-excel-file/universal-single-thread";
import writeExcelFile from "write-excel-file/universal-single-thread";
import { afterAll, describe, expect, it } from "vitest";
import { leftRows, textCells } from "../reconciliation.ts";

const folder = mkdtempSync(join(tmpdir(), "ddotskit-trials-"));
afterAll(() => rmSync(folder, { recursive: true }));

const script = fileURLToPath(new URL("./independent.py", import.meta.url));
const python = (args: string[], input = "") => execFileSync("python3", [script, ...args], { input, encoding: "utf8" });

describe("Excel libraries", () => {
  it("writes text and numbers that openpyxl reads back unchanged", async () => {
    const rows = [
      ...textCells.map((value) => [{ value, type: String }]),
      ...leftRows.map(([key, amount]) => [{ value: key, type: String }, { value: amount, type: Number }]),
    ];
    const path = join(folder, "written.xlsx");
    writeFileSync(path, Buffer.from(await writeExcelFile(rows).toArrayBuffer()));
    const read = JSON.parse(python(["read-xlsx", path])) as [unknown, string][][];
    expect(read.slice(0, textCells.length).map((row) => row[0])).toEqual(textCells.map((value) => [value, "s"]));
    expect(read.slice(textCells.length).map((row) => row.map(([value]) => value))).toEqual(leftRows);
  });

  it("reads text written by openpyxl without changing it", async () => {
    const path = join(folder, "openpyxl.xlsx");
    python(["write-xlsx", path], JSON.stringify(textCells));
    const [sheet] = await readExcelFile(readFileSync(path), { trim: false });
    expect(sheet!.data.map((row) => row[0])).toEqual(textCells);
  });
});

describe("PDF library", () => {
  async function pages(names: string[]) {
    const document = await PDFDocument.create();
    names.forEach((name, index) => document.addPage([200 + index * 100, 400]).drawText(name, { x: 40, y: 200 }));
    return document;
  }

  it("produces the page order and rotation of Demonstration C", async () => {
    const [a, b] = [await pages(["A1", "A2"]), await pages(["B1"])];
    const before = [await a.save(), await b.save()];
    const merged = await PDFDocument.create();
    const [b1] = await merged.copyPages(await PDFDocument.load(before[1]!), [0]);
    const [a1, a2] = await merged.copyPages(await PDFDocument.load(before[0]!), [0, 1]);
    for (const page of [b1!, a1!, a2!]) merged.addPage(page);
    a2!.setRotation(degrees(90));
    const path = join(folder, "merged.pdf");
    writeFileSync(path, await merged.save());
    const read = JSON.parse(python(["read-pdf", path])) as [number, number, string][];
    expect(read.map(([, rotation, text]) => [text.trim(), rotation])).toEqual([["B1", 0], ["A1", 0], ["A2", 90]]);
  });

  it.each(["AES-256", "AES-128", "RC4-128"])("opens a file that pypdf encrypted with %s", async (algorithm) => {
    const plain = join(folder, "plain.pdf");
    const locked = join(folder, `${algorithm}.pdf`);
    writeFileSync(plain, await (await pages(["A1", "A2"])).save());
    python(["encrypt-pdf", plain, locked, algorithm]);
    const bytes = readFileSync(locked);
    expect((await PDFDocument.load(bytes, { ignoreEncryption: true })).isEncrypted).toBe(true);
    await expect(PDFDocument.load(bytes, { password: "wrong" })).rejects.toThrow();
    const opened = await PDFDocument.load(bytes, { password: "open-me" });
    const copy = await PDFDocument.create();
    for (const page of await copy.copyPages(opened, [1, 0])) copy.addPage(page);
    const unlocked = join(folder, "unlocked.pdf");
    writeFileSync(unlocked, await copy.save());
    const read = JSON.parse(python(["read-pdf", unlocked])) as [number, number, string][];
    expect(read.map(([, , text]) => text.trim())).toEqual(["A2", "A1"]);
  });

  it("writes encryption that pypdf can open", async () => {
    const document = await pages(["A1"]);
    document.encrypt({ userPassword: "open-me", ownerPassword: "owner" });
    const path = join(folder, "encrypted.pdf");
    writeFileSync(path, await document.save());
    expect(() => python(["read-pdf", path, "wrong"])).toThrow();
    expect(JSON.parse(python(["read-pdf", path, "open-me"]))[0][2].trim()).toBe("A1");
  });
});
