import { cellText, columnNames, plainNumber, widthOf, type Cell } from "@ddotskit/codecs/table";
import type { CompareRule, Matching, UniqueRule } from "./task.ts";

type Rows = readonly (readonly Cell[])[];

const isEmpty = (row: readonly Cell[]) => row.every((cell) => cellText(cell) === "");

function prepare(rows: Rows, matching: Matching) {
  const names = columnNames(rows[0] ?? [], widthOf(rows), matching.header);
  const text = (cell: Cell | undefined) => {
    const spaced = matching.ignoreSpaces ? cellText(cell).trim().replace(/\s+/g, " ") : cellText(cell);
    return matching.ignoreCase ? spaced.toLocaleLowerCase("en") : spaced;
  };
  /** One text for several values that no other values can produce. */
  const keyOf = (row: readonly Cell[], columns: readonly number[]) => JSON.stringify(columns.map((at) => text(row[at])));
  return { names, text, keyOf, start: matching.header ? 1 : 0 };
}

export interface Repeats {
  /** Rows with equal values, the one that stays first. */
  groups: number[][];
  /** Chosen columns that this table does not have. */
  missing: string[];
}

export function findRepeats(rows: Rows, rule: UniqueRule): Repeats {
  const { names, keyOf, start } = prepare(rows, rule);
  const missing = rule.columns.filter((name) => !names.includes(name));
  if (missing.length > 0) return { groups: [], missing };
  const columns = rule.columns.length > 0 ? rule.columns.map((name) => names.indexOf(name)) : names.map((_, at) => at);
  const groups = new Map<string, number[]>();
  for (let row = start; row < rows.length; row++) {
    // Empty lines are spacing, not repeated records.
    if (isEmpty(rows[row]!)) continue;
    const key = keyOf(rows[row]!, columns);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  const repeated = [...groups.values()].filter((group) => group.length > 1);
  return { groups: rule.keep === "last" ? repeated.map((group) => [group.at(-1)!, ...group.slice(0, -1)]) : repeated, missing };
}

export function removeRepeats(rows: Rows, rule: UniqueRule, keptRows: readonly number[]): { rows: Cell[][]; removed: { row: number; cells: Cell[] }[]; missing: string[] } {
  const { groups, missing } = findRepeats(rows, rule);
  const kept = new Set(keptRows);
  const out = new Set(groups.flatMap(([, ...copies]) => copies).filter((row) => !kept.has(row)));
  return {
    rows: rows.filter((_, row) => !out.has(row)).map((row) => [...row]),
    removed: rows.flatMap((cells, row) => (out.has(row) ? [{ row, cells: [...cells] }] : [])),
    missing,
  };
}

export interface Change {
  column: string;
  from: Cell;
  to: Cell;
  /** Set when both values are numbers. */
  difference?: number;
}

export interface Comparison {
  keys: string[];
  names: { first: string[]; second: string[] };
  missing: string[];
  unchanged: { key: Cell[]; first: number; second: number }[];
  changed: { key: Cell[]; first: number; second: number; changes: Change[] }[];
  onlyFirst: number[];
  onlySecond: number[];
  /** Keys that appear more than once in a file, so no pair of rows is certain. */
  ambiguous: { key: Cell[]; first: number[]; second: number[] }[];
}

/** The column that is compared by when the person has not chosen one. */
export const usualKey = (first: readonly string[], second: readonly string[]) => first.find((name) => second.includes(name));

export function compareTables(first: Rows, second: Rows, rule: CompareRule): Comparison {
  const a = prepare(first, rule);
  const b = prepare(second, rule);
  const usual = usualKey(a.names, b.names);
  const keys = rule.keys.length > 0 ? rule.keys : usual === undefined ? [] : [usual];
  const missing = keys.filter((name) => !a.names.includes(name) || !b.names.includes(name));
  const result: Comparison = { keys, names: { first: a.names, second: b.names }, missing, unchanged: [], changed: [], onlyFirst: [], onlySecond: [], ambiguous: [] };
  if (missing.length > 0 || keys.length === 0) return result;

  // Duplicates are grouped before any values are compared.
  const groups = new Map<string, { first: number[]; second: number[] }>();
  const sides = [
    { side: "first", rows: first, table: a },
    { side: "second", rows: second, table: b },
  ] as const;
  for (const { side, rows, table } of sides) {
    const columns = keys.map((name) => table.names.indexOf(name));
    for (let row = table.start; row < rows.length; row++) {
      if (isEmpty(rows[row]!)) continue;
      const key = table.keyOf(rows[row]!, columns);
      let group = groups.get(key);
      if (!group) groups.set(key, (group = { first: [], second: [] }));
      group[side].push(row);
    }
  }

  const shared = a.names.filter((name) => b.names.includes(name) && !keys.includes(name)).map((name) => ({ name, at: a.names.indexOf(name), other: b.names.indexOf(name) }));
  for (const group of groups.values()) {
    const [one] = group.first;
    const [two] = group.second;
    const row = one !== undefined ? { cells: first[one]!, names: a.names } : { cells: second[two!]!, names: b.names };
    const key = keys.map((name) => row.cells[row.names.indexOf(name)] ?? null);
    if (group.first.length > 1 || group.second.length > 1) result.ambiguous.push({ key, ...group });
    else if (two === undefined) result.onlyFirst.push(one!);
    else if (one === undefined) result.onlySecond.push(two);
    else {
      const changes = shared.flatMap(({ name, at, other }): Change[] => {
        const from = first[one]![at] ?? null;
        const to = second[two]![other] ?? null;
        if (a.text(from) === b.text(to)) return [];
        const numbers = [plainNumber(from), plainNumber(to)] as const;
        if (numbers[0] === undefined || numbers[1] === undefined) return [{ column: name, from, to }];
        // Hides the rounding noise of binary fractions, such as 0.30000000000000004.
        const difference = Number((numbers[1] - numbers[0]).toPrecision(12));
        // The same number can be written in two ways, such as 10 and 10.0.
        return numbers[0] === numbers[1] ? [] : [{ column: name, from, to, difference }];
      });
      if (changes.length > 0) result.changed.push({ key, first: one, second: two, changes });
      else result.unchanged.push({ key, first: one, second: two });
    }
  }
  return result;
}
