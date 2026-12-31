import { cellText, columnNames, widthOf, type Cell } from "@ddotskit/codecs/table";
import type { CleanFacts, CleanRule, SummaryRule } from "./task.ts";

type Rows = readonly (readonly Cell[])[];

/** Marks that nobody sees, which programs put into copied text. Joiners stay, because Persian and emoji need them. */
const unseen = /[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\u00ad]/g;
const digits = /[\u0660-\u0669\u06f0-\u06f9]/g;

function cleanCell(cell: Cell, rule: CleanRule, letters: CleanRule["letters"]): Cell {
  if (typeof cell !== "string") return cell;
  let text = cell;
  if (rule.spaces) text = text.replace(unseen, "").replace(/[^\S\r\n]+/g, " ").replace(/ ?(\r\n?|\n) ?/g, "\n").trim();
  if (rule.digits) text = text.replace(digits, (digit) => String(digit.charCodeAt(0) & 0xf)).replace(/(?<=\d)\u066b(?=\d)/g, ".").replace(/(?<=\d)\u066c(?=\d{3})/g, "");
  if (letters === "upper") text = text.toLocaleUpperCase("en");
  if (letters === "lower") text = text.toLocaleLowerCase("en");
  if (letters === "title") text = text.toLocaleLowerCase("en").replace(/(?<![\p{L}\p{M}\p{N}'’])\p{L}/gu, (letter) => letter.toLocaleUpperCase("en"));
  return text === "" && cell !== "" ? null : text;
}

export interface Cleaned {
  rows: Cell[][];
  facts: CleanFacts;
}

/** Returns undefined when a chosen column does not exist. */
export function cleanTable(rows: Rows, rule: CleanRule): Cleaned | undefined {
  const width = widthOf(rows);
  const names = columnNames(rows[0] ?? [], width, rule.header);
  if (rule.columns.some((name) => !names.includes(name))) return undefined;
  const chosen = new Set(rule.columns.length > 0 ? rule.columns.map((name) => names.indexOf(name)) : names.keys());
  let cells = 0;
  const cleaned = rows.map((row, at) =>
    row.map((cell, column) => {
      // Headings keep their letters, because other files are matched by them.
      const next = cleanCell(cell, rule, chosen.has(column) && !(rule.header && at === 0) ? rule.letters : "keep");
      if (cellText(next) !== cellText(cell)) cells++;
      return next;
    }),
  );
  const isEmpty = (row: readonly Cell[]) => row.every((cell) => cellText(cell).trim() === "");
  const kept = rule.emptyRows ? cleaned.filter((row, at) => (rule.header && at === 0) || !isEmpty(row)) : cleaned;
  const start = rule.header ? 1 : 0;
  // A column with a heading but without a single value counts as empty too.
  const columns = Array.from({ length: width }, (_, at) => at).filter((at) => !rule.emptyColumns || kept.slice(start).some((row) => cellText(row[at]).trim() !== ""));
  const keepAll = columns.length === width || columns.length === 0;
  return { rows: keepAll ? kept : kept.map((row) => columns.map((at) => row[at] ?? null)), facts: { cells, rows: cleaned.length - kept.length, columns: keepAll ? 0 : width - columns.length } };
}

/** Reads numbers the way people type them: 1,250.50 and AED 1,250 count, dates and codes do not. */
export function amountOf(cell: Cell | undefined): number | undefined {
  if (typeof cell === "number") return cell;
  if (typeof cell !== "string") return undefined;
  const text = cell.trim();
  const match = /^(?:(?:[\p{Sc}]|\p{Lu}{3})\s?)?(-?)(?:[\p{Sc}]\s?)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(?:[\p{Sc}]|\p{Lu}{3}))?$/u.exec(text);
  if (!match) return undefined;
  const [, sign, whole, rest = ""] = match;
  if (whole!.length > 1 && whole!.startsWith("0")) return undefined;
  return Number(`${sign}${whole!.replaceAll(",", "")}${rest}`);
}

const decimals = (value: number) => /\.(\d+)$/.exec(String(value))?.[1]!.length ?? 0;

/** Groups rows by one or two columns and works out amounts. Returns undefined when a column does not exist. */
export function summarise(rows: Rows, { header, by, value, measures }: SummaryRule, words: { count: string; sum: string; average: string; least: string; most: string }): { rows: Cell[][]; skipped: number } | undefined {
  const names = columnNames(rows[0] ?? [], widthOf(rows), header);
  const places = (by.length > 0 ? by : names.slice(0, 1)).map((name) => names.indexOf(name));
  const amounts = value === "" ? -1 : names.indexOf(value);
  if (places.includes(-1) || (value !== "" && amounts < 0)) return undefined;
  const groups = new Map<string, { labels: Cell[]; count: number; values: number[] }>();
  let skipped = 0;
  for (const row of rows.slice(header ? 1 : 0)) {
    if (row.every((cell) => cellText(cell) === "")) continue;
    const labels = places.map((at) => cellText(row[at]).trim());
    const key = JSON.stringify(labels);
    const group = groups.get(key) ?? { labels: places.map((at) => (typeof row[at] === "string" ? row[at].trim() : (row[at] ?? null))), count: 0, values: [] };
    groups.set(key, group);
    group.count++;
    if (amounts < 0) continue;
    const amount = amountOf(row[amounts]);
    if (amount !== undefined) group.values.push(amount);
    else if (cellText(row[amounts]).trim() !== "") skipped++;
  }
  const used = measures.filter((measure) => measure === "count" || amounts >= 0);
  const work = { count: (group: { count: number }) => group.count, sum: total, average: (group: { values: number[] }) => (group.values.length === 0 ? null : Number((total(group)! / group.values.length).toPrecision(12))), least: limit(Math.min), most: limit(Math.max) } as const;
  const heading = [...places.map((at) => names[at]!), ...used.map((measure) => (measure === "count" ? words.count : `${words[measure]}: ${names[amounts]!}`))];
  return { rows: [heading, ...[...groups.values()].map((group): Cell[] => [...group.labels, ...used.map((measure) => work[measure](group))])], skipped };
}

/** Adds without the small errors of binary fractions, so 0.1 and 0.2 make 0.3. */
function total({ values }: { values: number[] }): number | null {
  if (values.length === 0) return null;
  const digits = Math.min(12, values.reduce((most, value) => Math.max(most, decimals(value)), 0));
  return Number(values.reduce((sum, value) => sum + value, 0).toFixed(digits));
}
const limit = (pick: (a: number, b: number) => number) => ({ values }: { values: number[] }) => (values.length === 0 ? null : values.reduce((a, b) => pick(a, b)));
