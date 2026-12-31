import { parseCsv, writeCsv, type CsvOptions } from "@ddotskit/codecs/csv";
import { decodeJson, JsonError, parseJson, placeOf, repeatedKeys, sameNumber, writeJson, type JsonNode } from "@ddotskit/codecs/json";
import { draftOf, looksLikeSchema, openSchema, SchemaError } from "@ddotskit/codecs/json-schema";
import { cellText, TableError, type Cell } from "@ddotskit/codecs/table";
import type { Limits } from "@ddotskit/registry";
import type { Result, Words } from "../runtime/protocol.ts";
import { Refusal, send, serve } from "../runtime/serve.ts";
import { differences } from "./difference.ts";
import { findLists, toTable } from "./flatten.ts";
import type { DiffFacts, JsonFacts, JsonInspect, JsonTask } from "./task.ts";

const shown = 200;
const shownText = 20_000;
const shownWidth = 120;
/** Reports are read in spreadsheet programs, so they carry the mark and no live formulas. */
const reportCsv = { delimiter: ",", byteOrderMark: true, protectFormulas: true } satisfies CsvOptions;

const read = async (file: File) => decodeJson(new Uint8Array(await file.arrayBuffer()));

/** The lines around an error, shortened to the part near it. */
function excerpt(text: string, error: JsonError): NonNullable<JsonFacts["error"]> {
  const { line, column } = placeOf(text, error.at);
  const all = text.split("\n", line + 2);
  const start = Math.max(0, column - 1 - shownWidth / 2);
  const from = Math.max(0, line - 3);
  const part = (own: string) => [...own.replace(/\r$/, "").replaceAll("\t", " ").replace("\ufeff", "")].slice(start, start + shownWidth).join("");
  return { code: error.code, line, column, before: column - 1 - start, lines: all.slice(from).map((own, at) => ({ number: from + at + 1, text: part(own) })) };
}

function inspect(text: string, options: JsonInspect, maxCells: number): JsonFacts {
  const facts: JsonFacts = { start: text.slice(0, shownText), lines: 1, repeated: [] };
  for (let at = text.indexOf("\n"); at !== -1; at = text.indexOf("\n", at + 1)) if (at < text.length - 1) facts.lines++;
  let root: JsonNode;
  try {
    root = parseJson(text, options);
  } catch (error) {
    if (!(error instanceof JsonError)) throw error;
    return { ...facts, error: excerpt(text, error) };
  }
  facts.root = root.kind;
  facts.repeated = repeatedKeys(root, 20).map(({ key, at }) => ({ key, line: placeOf(text, at).line }));
  if (options.schema) {
    const wanted = options.schema === "auto" ? undefined : options.schema;
    const draft = wanted ?? draftOf(root);
    facts.schema = { likely: looksLikeSchema(root), ...(draft && { draft }) };
    try {
      openSchema(root, wanted);
    } catch (error) {
      facts.schema.problem = error instanceof SchemaError ? error.code : "not-schema";
    }
  }
  if (options.table) {
    facts.lists = findLists(root);
    const table = toTable(root, options.table, maxCells);
    if (table) facts.table = { names: table.names, rows: table.rows.slice(0, 12), total: table.names.length > 0 ? table.rows.length : 0 };
  }
  return facts;
}

/** Reopens the finished text before it counts as ready, like every other result. */
function csvFile(rows: Cell[][], options: CsvOptions): Blob {
  const text = writeCsv(rows, options);
  const plain = { ...options, protectFormulas: false, byteOrderMark: false };
  const body = text.replace(/^\ufeff/, "");
  const reopened = parseCsv(body, options.delimiter);
  if (reopened.length !== rows.length || writeCsv(reopened, plain) !== body) throw new Refusal("verification");
  return new Blob([text], { type: "text/csv" });
}

/** The same values in the same order. Only layout may differ, and the order of keys when they were sorted. */
function same(first: JsonNode, second: JsonNode, sorted: boolean): boolean {
  if (first.kind !== second.kind) return false;
  if (first.kind === "object" && second.kind === "object") {
    const members = sorted ? [...first.members].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)) : first.members;
    return members.length === second.members.length && members.every(({ key, value }, at) => key === second.members[at]!.key && same(value, second.members[at]!.value, sorted));
  }
  if (first.kind === "array" && second.kind === "array") return first.items.length === second.items.length && first.items.every((item, at) => same(item, second.items[at]!, sorted));
  if (first.kind === "number" && second.kind === "number") return sameNumber(first.raw, second.raw);
  return (first as { value?: unknown }).value === (second as { value?: unknown }).value;
}

async function make(task: JsonTask, files: File[], limits: Limits, words: Words): Promise<Result> {
  const word = (key: string) => words[key] ?? key;
  const text = await read(files[0]!);
  const root = parseJson(text, task);
  const second = async () => parseJson(await read(files[1]!), task);
  switch (task.make) {
    case "format": {
      const written = writeJson(root, task);
      if (!same(root, parseJson(written), task.sortKeys)) throw new Refusal("verification");
      return { content: new Blob([written], { type: "application/json" }) };
    }
    case "validation": {
      const { count, violations } = openSchema(await second(), task.draft === "auto" ? undefined : task.draft)(root, Infinity);
      const placed = violations.map(({ at, ...violation }) => ({ ...violation, ...placeOf(text, at) }));
      return {
        content: csvFile([
          ["result", "location", "line", "column", "rule", "expected"].map(word),
          ...(count === 0 ? [[word("valid"), null, null, null, null, null]] : placed.map(({ pointer, line, column, rule, expected }): Cell[] => [word("invalid"), pointer || "/", line, column, rule, expected])),
        ], reportCsv),
        validation: { valid: count === 0, count, violations: placed.slice(0, shown) },
      };
    }
    case "difference": {
      const found = differences(root, await second(), task.rule);
      const counts: DiffFacts["counts"] = { changed: 0, type: 0, onlyFirst: 0, onlySecond: 0 };
      for (const { kind } of found) counts[kind]++;
      const short = (value: string) => (value.length > shownWidth ? `${value.slice(0, shownWidth - 1)}…` : value);
      return {
        content: csvFile([
          ["result", "path", "firstType", "secondType", "first", "second"].map(word),
          ...found.map(({ kind, path, fromType, toType, from, to }): Cell[] => [word(kind), path || "/", fromType, toType, from, to]),
        ], reportCsv),
        difference: { counts, differences: found.slice(0, shown).map((own) => ({ ...own, from: short(own.from), to: short(own.to) })) },
      };
    }
    case "table": {
      const table = toTable(root, task.rule, limits.maxCells);
      if (!table) throw new Refusal("process");
      return { content: csvFile([table.names, ...table.rows.map((row) => row.map((cell) => (typeof cell === "boolean" ? cellText(cell).toLowerCase() : cell)))], task) };
    }
  }
}

serve({
  async inspect({ input: { file }, limits, options }) {
    const wanted = options?.json ?? { relaxed: false };
    try {
      return { json: inspect(await read(file), wanted, limits.maxCells ?? Infinity) };
    } catch (error) {
      if (error instanceof JsonError) return "damaged";
      if (error instanceof TableError) return "too-many-cells";
      throw error;
    }
  },
  async make({ inputs, tasks, limits, words }) {
    for (const { id, task } of tasks) {
      if (task.kind !== "json") throw new Refusal("process");
      try {
        send({ type: "output", id, result: await make(task, inputs.map(({ file }) => file), limits, words) });
      } catch (error) {
        send({ type: "output-failed", id, code: error instanceof Refusal ? error.code : error instanceof TableError ? "too-many-cells" : "process" });
      }
    }
  },
});
