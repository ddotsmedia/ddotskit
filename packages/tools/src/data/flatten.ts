import { pointerOf, scalarText, writeJson, findNode, type JsonNode, type JsonPath } from "@ddotskit/codecs/json";
import { plainNumber, TableError, type Cell } from "@ddotskit/codecs/table";
import type { FlattenRule } from "./task.ts";

/** Lists that hold records. Looks inside objects only, because a list inside a list has no single table. */
export function findLists(root: JsonNode, most = 50): { pointer: string; count: number }[] {
  const found: { pointer: string; count: number }[] = [];
  const visit = (node: JsonNode, path: JsonPath): void => {
    if (found.length >= most || path.length > 6) return;
    if (node.kind === "array") found.push({ pointer: pointerOf(path), count: node.items.length });
    if (node.kind === "object") for (const { key, value } of node.members) visit(value, [...path, key]);
  };
  visit(root, []);
  return found;
}

type Row = Map<string, Cell>;
interface Flat {
  /** Values that belong to the whole record. */
  own: Row;
  /** One entry for each item of the lists inside it. */
  more: Row[];
}

/** Whole numbers that a spreadsheet can hold stay numbers. Long ones stay text, so no digit is lost. */
const cellOf = (node: Exclude<JsonNode, { kind: "object" | "array" }>): Cell => (node.kind === "null" ? null : node.kind === "number" ? (plainNumber(node.raw) ?? node.raw) : node.value);
const compact = (node: JsonNode) => writeJson(node, { indent: "", sortKeys: false });
const isScalar = (node: JsonNode): node is Exclude<JsonNode, { kind: "object" | "array" }> => node.kind !== "object" && node.kind !== "array";

function flatten(node: JsonNode, path: JsonPath, { arrays, joiner }: FlattenRule): Flat {
  const own: Row = new Map();
  const more: Row[] = [];
  const visit = (node: JsonNode, path: JsonPath): void => {
    const name = pointerOf(path);
    if (isScalar(node)) own.set(name, cellOf(node));
    else if (node.kind === "object") {
      if (node.members.length === 0 && path.length > 0) own.set(name, null);
      for (const { key, value } of node.members) visit(value, [...path, key]);
    } else if (arrays === "text") own.set(name, compact(node));
    else if (node.items.length === 0) own.set(name, null);
    else if (arrays === "join") own.set(name, node.items.map((item) => (isScalar(item) ? (item.kind === "null" ? "" : scalarText(item, false)) : compact(item))).join(joiner));
    else if (arrays === "columns") node.items.forEach((item, at) => visit(item, [...path, at]));
    else for (const item of node.items) more.push(...rowsOf(flatten(item, path, { list: null, arrays, joiner })));
  };
  visit(node, path);
  return { own, more };
}

const rowsOf = ({ own, more }: Flat): Row[] => (more.length === 0 ? [own] : more.map((row) => new Map([...own, ...row])));

export interface FlatTable {
  names: string[];
  rows: Cell[][];
}

/** Returns undefined when the chosen list does not exist. */
export function toTable(root: JsonNode, rule: FlattenRule, maxCells = Infinity): FlatTable | undefined {
  const pointer = rule.list ?? findLists(root)[0]?.pointer;
  const list = pointer === undefined ? undefined : findNode(root, pointer);
  if (rule.list !== null && list?.kind !== "array") return undefined;
  // A document without a list is one record.
  const records = list?.kind === "array" ? list.items : [root];
  const columns = new Map<string, number>();
  const rows: Row[] = [];
  let cells = 0;
  for (const record of records) {
    for (const row of rowsOf(flatten(record, [], rule))) {
      for (const name of row.keys()) if (!columns.has(name)) columns.set(name, columns.size);
      rows.push(row);
      cells += row.size;
      if (cells > maxCells || rows.length * columns.size > maxCells * 4) throw new TableError("too-many-cells");
    }
  }
  // An empty list or object in one record needs no column when its parts have columns from other records.
  const parents = new Set([...columns.keys()].flatMap((name) => [...name.matchAll(/\//g)].map(({ index }) => name.slice(0, index))));
  const pointers = [...columns.keys()].filter((name) => !parents.has(name) || rows.some((row) => (row.get(name) ?? null) !== null));
  return { names: readable(pointers), rows: rows.map((row) => pointers.map((name) => row.get(name) ?? null)) };
}

/** `/address/city` reads `address.city`. Two places never share a name, even when a key holds a dot. */
function readable(pointers: readonly string[]): string[] {
  const used = new Set<string>();
  return pointers.map((pointer) => {
    const base = pointer.slice(1).replaceAll("/", ".").replaceAll("~1", "/").replaceAll("~0", "~") || "value";
    let name = base;
    for (let number = 2; used.has(name); number++) name = `${base} (${number})`;
    used.add(name);
    return name;
  });
}
