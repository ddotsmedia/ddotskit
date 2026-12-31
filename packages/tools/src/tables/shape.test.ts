import { describe, expect, it } from "vitest";
import type { Cell } from "@ddotskit/codecs/table";
import type { ReadySource } from "../runtime/workflow.ts";
import { chooseColumnsTool, groupRows, joinTables, joinTablesTool, mostGroups, pickColumns, splitTableTool } from "./index.ts";

const table = (id: string, first: Cell[], more: object = {}): ReadySource => ({ id, path: `${id}.csv`, type: "text/csv", bytes: 1, modified: 0, table: { sheets: [{ name: id, rows: 3, width: first.length, first, preview: [first] }], ...more } });

describe("join tables", () => {
  const a = { name: "a.csv", rows: [["id", "name"], ["1", "Layla"], ["", ""]] };
  const b = { name: "b.csv", rows: [["name", "city", "id"], ["Omar", "Dubai", "2"]] };
  it("meets columns by name and leaves gaps empty", () => {
    expect(joinTables([a, b], { header: true })).toEqual([["id", "name", "city"], ["1", "Layla", null], ["2", "Omar", "Dubai"]]);
  });
  it("names the file of each row when asked", () => {
    expect(joinTables([a, b], { header: true, origin: "File" }).map((row) => row[0])).toEqual(["File", "a.csv", "b.csv"]);
  });
  it("goes by position without headings", () => {
    expect(joinTables([{ name: "a", rows: [["1", "2"]] }, { name: "b", rows: [["3"], ["4", "5", "6"]] }], { header: false })).toEqual([["1", "2", null], ["3", null, null], ["4", "5", "6"]]);
  });
  it("keeps every cell under repeated headings", () => {
    expect(joinTables([{ name: "a", rows: [["x", "x", ""], ["1", "2", "3"]] }], { header: true })).toEqual([["x", "x (2)", "#3"], ["1", "2", "3"]]);
  });
  it("reads every file for one output", () => {
    expect(joinTablesTool.plan([table("a", ["id"]), table("b", ["id"])], joinTablesTool.defaults, {}).outputs).toMatchObject([{ name: "joined.xlsx", inputs: ["a", "b"], task: { others: [{}], names: ["a.csv", "b.csv"] } }]);
  });
});

describe("split a table", () => {
  it("groups rows by the value without the spaces around it", () => {
    expect([...groupRows([["city"], ["Dubai"], [" Dubai "], [""], ["Sharjah"], [null, "x"]], 0, true)].map(([value, rows]) => [value, rows.length])).toEqual([["Dubai", 2], ["Sharjah", 1], ["", 1]]);
  });
  const groups = (values: string[], missing = false) => ({ groups: { missing, values: values.map((value) => ({ value, rows: 1 })) } });
  it("makes a safe and separate name for every value", () => {
    const { outputs } = splitTableTool.plan([table("list", ["city"], groups(["Dubai", "dubai", "a/b", "", "1.5"]))], splitTableTool.defaults, {});
    expect(outputs.map(({ name }) => name)).toEqual(["list-Dubai.xlsx", "list-dubai-2.xlsx", "list-a b.xlsx", "list-empty.xlsx", "list-1.5.xlsx"]);
    expect(splitTableTool.plan([table("list", ["city"], groups(["Dubai", "Ajman"]))], { ...splitTableTool.defaults, into: "sheets" }, {}).outputs.map(({ name }) => name)).toEqual(["list-split.xlsx"]);
  });
  it("refuses too many values, a missing column, and sheets in a CSV file", () => {
    const reasons = (more: object) => splitTableTool.plan([table("list", ["city"], more)], splitTableTool.defaults, {}).problems?.map(({ reason }) => reason);
    expect(reasons(groups(Array.from({ length: mostGroups + 1 }, (_, at) => String(at))))).toEqual(["too-many-values"]);
    expect(reasons(groups([], true))).toEqual(["missing-columns"]);
    expect(splitTableTool.settingsSchema.safeParse({ ...splitTableTool.defaults, into: "sheets", format: "csv" }).success).toBe(false);
  });
});

describe("choose columns", () => {
  const rows = [["id", "name", "city"], ["1", "Layla"]];
  it("follows the chosen order", () => {
    expect(pickColumns(rows, ["city", "id"], true)).toEqual([["city", "id"], [null, "1"]]);
    expect(pickColumns(rows, [], true)).toEqual(rows);
    expect(pickColumns(rows, ["gone"], true)).toBeUndefined();
  });
  it("names the files that lack a column", () => {
    const { outputs, problems } = chooseColumnsTool.plan([table("a", ["id", "city"]), table("b", ["id"])], { ...chooseColumnsTool.defaults, columns: ["city"] }, {});
    expect(outputs.map(({ name }) => name)).toEqual(["a-columns.xlsx"]);
    expect(problems).toEqual([{ sourceId: "b", reason: "missing-columns" }]);
  });
});
