import { cellText, columnNames, widthOf, type Cell } from "@ddotskit/codecs/table";

type Rows = readonly (readonly Cell[])[];
const isEmpty = (row: readonly Cell[]) => row.every((cell) => cellText(cell) === "");

export interface JoinPart {
  /** Written next to each row when the person wants to know where it came from. */
  name: string;
  rows: Rows;
}

/** Which columns the joined table has, in the order they first appear. */
export function joinedColumns(parts: readonly { first: readonly Cell[]; width: number }[], header: boolean): string[] {
  return [...new Set(parts.flatMap(({ first, width }) => columnNames(first, width, header)))];
}

/** Puts tables under each other. With headings, columns meet by their name. Without, by their position. */
export function joinTables(parts: readonly JoinPart[], { header, origin }: { header: boolean; origin?: string }): Cell[][] {
  const tables = parts.map(({ name, rows }) => ({ name, rows: rows.slice(header ? 1 : 0), first: rows[0] ?? [], width: widthOf(rows) }));
  const columns = joinedColumns(tables, header);
  const joined: Cell[][] = header ? [[...(origin !== undefined ? [origin] : []), ...columns]] : [];
  for (const { name, rows, first, width } of tables) {
    const places = columnNames(first, width, header).map((own) => columns.indexOf(own));
    for (const row of rows) {
      if (isEmpty(row)) continue;
      const cells = Array<Cell>(columns.length).fill(null);
      row.forEach((cell, at) => (cells[places[at]!] = cell));
      joined.push(origin !== undefined ? [name, ...cells] : cells);
    }
  }
  return joined;
}

const valueOf = (row: readonly Cell[], column: number) => cellText(row[column]).trim();

/** Position of a column, the first one when no name is given, or -1. */
export const columnAt = (rows: Rows, column: string, header: boolean) => (column === "" ? 0 : columnNames(rows[0] ?? [], widthOf(rows), header).indexOf(column));

/** Every value in the column, with the rows that hold it, in the order they first appear. */
export function groupRows(rows: Rows, column: number, header: boolean): Map<string, Cell[][]> {
  const groups = new Map<string, Cell[][]>();
  for (const row of rows.slice(header ? 1 : 0)) {
    if (isEmpty(row)) continue;
    const value = valueOf(row, column);
    const group = groups.get(value);
    if (group) group.push([...row]);
    else groups.set(value, [[...row]]);
  }
  return groups;
}

/** Returns undefined when a column does not exist. */
export function pickColumns(rows: Rows, columns: readonly string[], header: boolean): Cell[][] | undefined {
  if (columns.length === 0) return rows.map((row) => [...row]);
  const names = columnNames(rows[0] ?? [], widthOf(rows), header);
  const places = columns.map((name) => names.indexOf(name));
  if (places.includes(-1)) return undefined;
  return rows.map((row) => places.map((at) => row[at] ?? null));
}
