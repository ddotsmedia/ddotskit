import { decodeText, detectDelimiter, detectEncoding, parseCsv, writeCsv, type CsvOptions } from "@ddotskit/codecs/csv";
import { cellText, plainNumber, TableError, widthOf, type Cell, type Sheet } from "@ddotskit/codecs/table";
import { readWorkbook, writeWorkbook, type NewSheet } from "@ddotskit/codecs/workbook";
import type { Limits } from "@ddotskit/registry";
import type { Result, Words } from "../runtime/protocol.ts";
import { Refusal, send, serve } from "../runtime/serve.ts";
import { cleanTable, summarise } from "./clean.ts";
import { compareTables, findRepeats, removeRepeats } from "./match.ts";
import { columnAt, groupRows, joinTables, pickColumns } from "./shape.ts";
import type { ReadOptions, TableFacts, TableTask } from "./task.ts";

const previewRows = 30;
const previewColumns = 30;
const shownGroups = 200;
const shownChanges = 200;
/** One more than a split can make files, so the page knows when there are too many. */
const mostListed = 201;
/** Text files are written for spreadsheet programs, so they carry the mark and no live formulas. */
const usualCsv = { delimiter: ",", byteOrderMark: true, protectFormulas: true } satisfies CsvOptions;

interface Opened extends Pick<TableFacts, "encoding" | "delimiter"> {
  sheets: Sheet[];
}

const isWorkbook = (file: File) => /\.xlsx$/i.test(file.name);

/** The last file that was opened. Splitting a table asks for the same one again and again. */
let last: { file: File; key: string; opened: Promise<Opened> } | undefined;

function open(file: File, { encoding, delimiter }: ReadOptions, limits: Limits): Promise<Opened> {
  const key = `${encoding}${delimiter}`;
  if (last?.file !== file || last.key !== key) last = { file, key, opened: openAgain(file, { encoding, delimiter }, limits) };
  return last.opened;
}

async function openAgain(file: File, read: ReadOptions, limits: Limits): Promise<Opened> {
  const maxCells = limits.maxCells ?? Infinity;
  if (isWorkbook(file)) return { sheets: await readWorkbook(file, { maxCells, maxExpandedBytes: limits.maxExpandedBytes ?? Infinity }) };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const encoding = read.encoding === "auto" ? detectEncoding(bytes) : read.encoding;
  const text = decodeText(bytes, encoding);
  // Text never contains this character. Pictures and programs do.
  if (text.slice(0, 10_000).includes("\0")) throw new TableError("damaged");
  const delimiter = read.delimiter === "auto" ? detectDelimiter(text) : read.delimiter;
  return { encoding, delimiter, sheets: [{ name: file.name.replace(/\.[^.]+$/, ""), rows: parseCsv(text, delimiter, maxCells) }] };
}

const chosenSheet = ({ sheets }: Opened, { sheet }: ReadOptions): Sheet => {
  const chosen = sheet === undefined ? sheets[0] : sheets.find(({ name }) => name === sheet);
  if (!chosen) throw new Refusal("process");
  return chosen;
};

async function make(task: TableTask, files: File[], limits: Limits, words: Words): Promise<Result> {
  const opened = await open(files[0]!, task.read, limits);
  const sheet = chosenSheet(opened, task.read);
  const word = (key: string) => words[key] ?? key;
  switch (task.make) {
    case "workbook": {
      return { content: await writeWorkbook([{ name: sheet.name, header: task.header, rows: typed(sheet.rows, task) }]) };
    }
    case "csv":
      return { content: csvFile(sheet.rows, task.csv) };
    case "unique": {
      const { rows, removed, missing } = removeRepeats(sheet.rows, task.rule, task.keptRows);
      if (missing.length > 0) throw new Refusal("process");
      if (task.format === "csv") return { content: csvFile(rows, usualCsv) };
      const { header } = task.rule;
      const heading = [word("row"), ...(header ? (sheet.rows[0] ?? []) : [])];
      return {
        content: await writeWorkbook([
          { name: sheet.name, header, rows },
          { name: word("removed"), header: true, rows: [heading, ...removed.map(({ row, cells }) => [row + 1, ...cells])] },
        ]),
      };
    }
    case "joined": {
      const parts = [{ name: task.names[0]!, rows: sheet.rows }];
      let cells = sheet.rows.reduce((sum, row) => sum + row.length, 0);
      for (const [at, read] of task.others.entries()) {
        const { rows } = chosenSheet(await open(files[at + 1]!, read, limits), read);
        cells += rows.reduce((sum, row) => sum + row.length, 0);
        if (cells > (limits.maxCells ?? Infinity)) throw new TableError("too-many-cells");
        parts.push({ name: task.names[at + 1]!, rows });
      }
      return tableFile(word("joined"), joinTables(parts, { header: task.header, ...(task.origin && { origin: word("file") }) }), task);
    }
    case "part":
    case "sheets": {
      const column = columnAt(sheet.rows, task.column, task.header);
      if (column < 0) throw new Refusal("process");
      const groups = groupRows(sheet.rows, column, task.header);
      const heading = task.header ? [[...(sheet.rows[0] ?? [])]] : [];
      if (task.make === "part") {
        const rows = groups.get(task.value);
        if (!rows) throw new Refusal("process");
        return tableFile(task.value || word("empty"), [...heading, ...rows], task);
      }
      return { content: await writeWorkbook([...groups].map(([value, rows]) => ({ name: value || word("empty"), header: task.header, rows: typed([...heading, ...rows], task) }))) };
    }
    case "columns": {
      const rows = pickColumns(sheet.rows, task.columns, task.header);
      if (!rows) throw new Refusal("process");
      return tableFile(sheet.name, rows, task);
    }
    case "cleaned": {
      const cleaned = cleanTable(sheet.rows, task.rule);
      if (!cleaned) throw new Refusal("process");
      return tableFile(sheet.name, cleaned.rows, { ...task, header: task.rule.header });
    }
    case "summary": {
      const summary = summarise(sheet.rows, task.rule, summaryWords(word));
      if (!summary) throw new Refusal("process");
      return tableFile(word("summary"), summary.rows, { header: true, numbers: false, format: task.format });
    }
    case "comparison": {
      const other = chosenSheet(await open(files[1]!, task.readSecond, limits), task.readSecond);
      return compare(sheet.rows, other.rows, task, word);
    }
  }
}

const summaryWords = (word: (key: string) => string) => ({ count: word("count"), sum: word("sum"), average: word("average"), least: word("least"), most: word("most") });

/** Turns text that is certainly a number into one, except in the headings. */
const typed = (rows: Cell[][], { numbers, header }: { numbers: boolean; header: boolean }) => rows.map((row, at) => (numbers && !(header && at === 0) ? row.map((cell) => plainNumber(cell) ?? cell) : row));

async function tableFile(name: string, rows: Cell[][], options: { numbers: boolean; header: boolean; format: "xlsx" | "csv" }): Promise<Result> {
  // In a CSV file a number is only its text, which stays as it was written.
  return { content: options.format === "csv" ? csvFile(rows, usualCsv) : await writeWorkbook([{ name, header: options.header, rows: typed(rows, options) }]) };
}

function csvFile(rows: Cell[][], options: CsvOptions): Blob {
  const text = writeCsv(rows, options);
  // Reopened before it counts as ready, like every other result.
  const reopened = parseCsv(text.replace(/^\ufeff/, ""), options.delimiter);
  const plain = { ...options, protectFormulas: false, byteOrderMark: false };
  const rewritten = writeCsv(reopened, plain);
  if (rewritten !== text.replace(/^\ufeff/, "") || reopened.length !== rows.length) throw new Refusal("verification");
  return new Blob([text], { type: "text/csv" });
}

async function compare(first: Cell[][], second: Cell[][], { rule, names }: Extract<TableTask, { make: "comparison" }>, word: (key: string) => string): Promise<Result> {
  const result = compareTables(first, second, rule);
  if (result.missing.length > 0 || result.keys.length === 0) throw new Refusal("process");
  const count = (value: number): Cell => value;
  const full = (rows: Cell[][], headings: string[], picked: number[]): Cell[][] => [headings, ...picked.map((row) => rows[row]!)];
  const either = [...new Set([...result.names.first, ...result.names.second])];
  const arranged = (cells: Cell[], names: string[]) => either.map((name): Cell => cells[names.indexOf(name)] ?? null);
  const sheets: NewSheet[] = [
    {
      name: word("summary"),
      header: true,
      rows: [
        [word("result"), word("count")],
        [word("unchanged"), count(result.unchanged.length)],
        [word("changed"), count(result.changed.length)],
        [word("onlyFirst"), count(result.onlyFirst.length)],
        [word("onlySecond"), count(result.onlySecond.length)],
        [word("ambiguous"), count(result.ambiguous.length)],
        [null, null],
        [word("first"), names[0]],
        [word("second"), names[1]],
        [word("keys"), result.keys.join(", ")],
      ],
    },
    {
      name: word("changed"),
      header: true,
      rows: [[...result.keys, word("column"), word("first"), word("second"), word("difference")], ...result.changed.flatMap(({ key, changes }) => changes.map(({ column, from, to, difference }): Cell[] => [...key, column, from, to, difference ?? null]))],
    },
    { name: word("onlyFirst"), header: true, rows: full(first, result.names.first, result.onlyFirst) },
    { name: word("onlySecond"), header: true, rows: full(second, result.names.second, result.onlySecond) },
    {
      name: word("ambiguous"),
      header: true,
      // Every source row is kept, so the person can decide which ones belong together.
      rows: [
        [word("file"), word("row"), ...either],
        ...result.ambiguous.flatMap((group) => [
          ...group.first.map((row): Cell[] => [names[0], row + 1, ...arranged(first[row]!, result.names.first)]),
          ...group.second.map((row): Cell[] => [names[1], row + 1, ...arranged(second[row]!, result.names.second)]),
        ]),
      ],
    },
    { name: word("unchanged"), header: true, rows: full(first, result.names.first, result.unchanged.map((pair) => pair.first)) },
  ];
  const text = (key: Cell[]) => key.map(cellText).join(", ");
  return {
    content: await writeWorkbook(sheets),
    comparison: {
      unchanged: result.unchanged.length,
      changed: result.changed.length,
      onlyFirst: result.onlyFirst.length,
      onlySecond: result.onlySecond.length,
      ambiguous: result.ambiguous.length,
      changes: result.changed.flatMap(({ key, changes }) => changes.map(({ column, from, to, difference }) => ({ key: text(key), column, from: cellText(from), to: cellText(to), ...(difference !== undefined && { difference }) }))).slice(0, shownChanges),
      ambiguousKeys: result.ambiguous.slice(0, shownChanges).map((group) => ({ key: text(group.key), first: group.first.length, second: group.second.length })),
    },
  };
}

serve({
  async inspect({ input: { file }, limits, options }) {
    const read = options?.read ?? { encoding: "auto", delimiter: "auto" };
    try {
      const opened = await open(file, read, limits);
      const facts: TableFacts = {
        sheets: opened.sheets.map(({ name, rows }) => ({ name, rows: rows.length, width: widthOf(rows), first: rows[0] ?? [], preview: rows.slice(0, previewRows).map((row) => row.slice(0, previewColumns)) })),
        ...(opened.encoding && { encoding: opened.encoding }),
        ...(opened.delimiter && { delimiter: opened.delimiter }),
      };
      if (options?.unique) {
        const { rows } = chosenSheet(opened, read);
        const { groups, missing } = findRepeats(rows, options.unique);
        facts.repeated = {
          missing,
          count: groups.reduce((sum, group) => sum + group.length - 1, 0),
          groups: groups.slice(0, shownGroups).map((group) => group.map((row) => ({ row, cells: rows[row]!.slice(0, previewColumns) }))),
        };
      }
      if (options?.groups) {
        const { column, header } = options.groups;
        const { rows } = chosenSheet(opened, read);
        const at = columnAt(rows, column, header);
        facts.groups = { missing: at < 0, values: at < 0 ? [] : [...groupRows(rows, at, header)].slice(0, mostListed).map(([value, own]) => ({ value, rows: own.length })) };
      }
      if (options?.clean) {
        const cleaned = cleanTable(chosenSheet(opened, read).rows, options.clean);
        if (cleaned) facts.cleaning = cleaned.facts;
      }
      if (options?.summary) {
        // The page puts its own words into the headings.
        const summary = summarise(chosenSheet(opened, read).rows, options.summary, summaryWords((key) => key));
        if (summary) facts.summary = { preview: summary.rows.slice(1, previewRows + 1), rows: summary.rows.length - 1, skipped: summary.skipped };
      }
      return { table: facts };
    } catch (error) {
      if (error instanceof TableError && error.code !== "long-text") return error.code;
      throw error;
    }
  },
  async make({ inputs, tasks, limits, words }) {
    for (const { id, task } of tasks) {
      if (task.kind !== "table") throw new Refusal("process");
      try {
        send({ type: "output", id, result: await make(task, inputs.map(({ file }) => file), limits, words) });
      } catch (error) {
        const code = error instanceof Refusal ? error.code : error instanceof TableError && (error.code === "long-text" || error.code === "too-many-cells") ? error.code : error instanceof TableError ? "verification" : "process";
        send({ type: "output-failed", id, code });
      }
    }
  },
});
