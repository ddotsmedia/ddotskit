import { describe, expect, it } from "vitest";
import { readWorkbook, sheetNames, writeWorkbook } from "./workbook.ts";

const limits = { maxCells: 1000, maxExpandedBytes: 10_000_000 };

describe("workbooks", () => {
  it("keeps identifiers, spaces, formula-like text, Arabic and empty cells", async () => {
    const rows = [["id", "note", "n"], ["001", "=1+1", 1.5], [" 1 ", "مرحبا\nسطر", true], [null, "x", -0.1], ["12345678901234567890", "", 0]];
    const file = await writeWorkbook([{ name: "A/B", header: true, rows }, { name: "Empty", header: false, rows: [] }]);
    const [first, second] = await readWorkbook(file, limits);
    expect(first).toEqual({ name: "A B", rows: rows.map((row) => row.map((cell) => (cell === "" ? null : cell))) });
    expect(second).toEqual({ name: "Empty", rows: [] });
  });
  it("turns line breaks into the only kind a workbook has, and drops control characters", async () => {
    const [sheet] = await readWorkbook(await writeWorkbook([{ name: "S", header: false, rows: [["a\r\nb\u0001"]] }]), limits);
    expect(sheet!.rows).toEqual([["a\nb"]]);
  });
  it("refuses what does not fit, and files that are not workbooks", async () => {
    await expect(writeWorkbook([{ name: "S", header: false, rows: [["x".repeat(32_768)]] }])).rejects.toThrow("long-text");
    const file = await writeWorkbook([{ name: "S", header: false, rows: [[1, 2, 3]] }]);
    await expect(readWorkbook(file, { ...limits, maxCells: 2 })).rejects.toThrow("too-many-cells");
    await expect(readWorkbook(file, { ...limits, maxExpandedBytes: 100 })).rejects.toThrow("too-many-cells");
    await expect(readWorkbook(new Blob(["a,b"]), limits)).rejects.toThrow("damaged");
    await expect(readWorkbook(new Blob([Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3])]), limits)).rejects.toThrow("protected");
  });
  it("makes sheet names that Excel accepts", () => {
    expect(sheetNames(["a:b", "A b", "", "x".repeat(40), "x".repeat(40)])).toEqual(["a b", "A b 2", "Sheet", "x".repeat(31), `${"x".repeat(29)} 2`]);
  });
});
