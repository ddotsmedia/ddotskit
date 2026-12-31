import readExcelFile from "read-excel-file/universal-single-thread";
import writeExcelFile from "write-excel-file/universal-single-thread";
import { cellText, TableError, widthOf, type Cell, type Sheet } from "./table.ts";
import { ArchiveError, readArchive } from "./zip.ts";

/** The most characters Excel accepts in one cell. */
const longestCell = 32_767;
const mostRows = 1_048_576;
const mostColumns = 16_384;

export interface WorkbookLimits {
  maxCells: number;
  maxExpandedBytes: number;
}

export async function readWorkbook(file: Blob, { maxCells, maxExpandedBytes }: WorkbookLimits): Promise<Sheet[]> {
  const start = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  // Password-protected workbooks are wrapped in an older container.
  if (start[0] === 0xd0 && start[1] === 0xcf) throw new TableError("protected");
  let expanded = 0;
  try {
    for (const { bytes } of await readArchive(file, 10_000)) expanded += bytes;
  } catch (error) {
    if (error instanceof ArchiveError) throw new TableError("damaged");
    throw error;
  }
  // A small file can be crafted to expand without end.
  if (expanded > maxExpandedBytes) throw new TableError("too-many-cells");
  let sheets;
  try {
    // Without `trim: false` the library silently removes spaces.
    sheets = await readExcelFile(await file.arrayBuffer(), { trim: false });
  } catch {
    throw new TableError("damaged");
  }
  let cells = 0;
  return sheets.map(({ sheet, data }) => {
    for (const row of data) cells += row.length;
    if (cells > maxCells) throw new TableError("too-many-cells");
    return { name: sheet, rows: data.map((row) => row.map(toCell)) };
  });
}

function toCell(value: unknown): Cell {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return dateText(value);
  return typeof value === "number" || typeof value === "boolean" ? value : String(value);
}

function dateText(date: Date): string {
  if (Number.isNaN(date.getTime())) return "";
  const [day, time] = new Date(Math.round(date.getTime() / 1000) * 1000).toISOString().slice(0, 19).split("T") as [string, string];
  // Excel stores a time of day as a moment on its day zero.
  if (day === "1899-12-31" || day === "1899-12-30") return time;
  return time === "00:00:00" ? day : `${day} ${time}`;
}

/** What a workbook can store. XML turns every line break into one character and has no control characters. */
// eslint-disable-next-line no-control-regex
const storable = (cell: Cell) => (typeof cell === "string" ? cell.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "") : cell);

export interface NewSheet extends Sheet {
  /** Makes the first row bold and keeps it in view. */
  header: boolean;
}

/** Writes the workbook, then reopens it and compares every cell. */
export async function writeWorkbook(wanted: readonly NewSheet[]): Promise<Blob> {
  const sheets = wanted.map((sheet) => ({ ...sheet, rows: sheet.rows.map((row) => row.map(storable)) }));
  for (const { rows } of sheets) {
    if (rows.length > mostRows || widthOf(rows) > mostColumns) throw new TableError("too-many-cells");
    if (rows.some((row) => row.some((cell) => typeof cell === "string" && cell.length > longestCell))) throw new TableError("long-text");
  }
  const names = sheetNames(sheets.map(({ name }) => name));
  const file = await writeExcelFile(
    sheets.map(({ rows, header }, at) => ({
      sheet: names[at]!,
      ...(header && rows.length > 1 && { stickyRowsCount: 1 }),
      columns: widths(rows).map((width) => ({ width })),
      data: rows.map((row, index) =>
        row.map((cell) => {
          if (cell === null || cell === "") return null;
          const style = header && index === 0 ? ({ fontWeight: "bold" } as const) : {};
          // Naming the type keeps formula-like text and long identifiers as text.
          if (typeof cell === "string") return { value: cell, type: String, ...style };
          return typeof cell === "number" ? { value: cell, type: Number, ...style } : { value: cell, type: Boolean, ...style };
        }),
      ),
    })),
  ).toArrayBuffer();
  const content = new Blob([file as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  if (!(await matches(content, sheets))) throw new TableError("damaged");
  return content;
}

function widths(rows: readonly (readonly Cell[])[]): number[] {
  const found: number[] = [];
  for (const row of rows.slice(0, 200)) row.forEach((cell, at) => (found[at] = Math.min(60, Math.max(found[at] ?? 8, cellText(cell).length + 2))));
  return Array.from(found, (width) => width ?? 8);
}

/** Excel refuses some characters, names over 31 characters and names that differ only in letter case. */
export function sheetNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const clean = name.replace(/[[\]:*?/\\]/g, " ").replace(/^'+|'+$/g, "").trim() || "Sheet";
    let candidate = clean.slice(0, 31);
    for (let number = 2; used.has(candidate.toLowerCase()); number++) candidate = `${clean.slice(0, 31 - String(number).length - 1)} ${number}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

async function matches(file: Blob, sheets: readonly Sheet[]): Promise<boolean> {
  const read = await readWorkbook(file, { maxCells: Infinity, maxExpandedBytes: Infinity });
  return (
    read.length === sheets.length &&
    sheets.every(({ rows }, at) => {
      const found = read[at]!.rows;
      const isEmpty = (cell: Cell | undefined) => cell === null || cell === undefined || cell === "";
      return rows.every((row, y) => row.every((cell, x) => (isEmpty(cell) ? isEmpty(found[y]?.[x]) : found[y]?.[x] === cell)));
    })
  );
}
