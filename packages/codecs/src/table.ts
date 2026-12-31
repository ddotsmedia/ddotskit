/** Dates are text in the ISO form. Everything typed as text stays text, so "001" is never 1. */
export type Cell = string | number | boolean | null;
export interface Sheet {
  name: string;
  rows: Cell[][];
}

export type TableProblem = "damaged" | "too-many-cells" | "protected" | "long-text";
export class TableError extends Error {
  readonly code: TableProblem;
  constructor(code: TableProblem) {
    super(code);
    this.code = code;
  }
}

export const cellText = (cell: Cell | undefined): string => (cell === null || cell === undefined ? "" : typeof cell === "boolean" ? (cell ? "TRUE" : "FALSE") : String(cell));

/** Text that is certainly a number and survives the change: no leading zeros, no more digits than a number holds. */
export function plainNumber(cell: Cell | undefined): number | undefined {
  if (typeof cell === "number") return cell;
  if (typeof cell !== "string" || !/^-?(0|[1-9]\d*)(\.\d+)?$/.test(cell) || cell.replace(/\D/g, "").length > 15) return undefined;
  return Number(cell);
}

export const longestName = 200;

/** Names for every column. Empty and repeated headings are numbered, so each name means one column. */
export function columnNames(first: readonly Cell[], width: number, header: boolean): string[] {
  const used = new Set<string>();
  return Array.from({ length: width }, (_, at) => {
    const own = header ? cellText(first[at]).trim().slice(0, longestName - 6) : "";
    const base = own || `#${at + 1}`;
    let name = base;
    for (let number = 2; used.has(name); number++) name = `${base} (${number})`;
    used.add(name);
    return name;
  });
}

export const widthOf = (rows: readonly (readonly Cell[])[]) => rows.reduce((most, row) => Math.max(most, row.length), 0);
