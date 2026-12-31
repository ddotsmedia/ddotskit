import { parseJson } from "@ddotskit/codecs/json";
import { describe, expect, it } from "vitest";
import { differences } from "./difference.ts";
import { findLists, toTable } from "./flatten.ts";
import type { FlattenRule } from "./task.ts";

const rule: FlattenRule = { list: null, arrays: "rows", joiner: "; " };
const table = (value: unknown, change: Partial<FlattenRule> = {}) => toTable(parseJson(typeof value === "string" ? value : JSON.stringify(value)), { ...rule, ...change });

describe("toTable", () => {
  const orders = { shop: "Dune", orders: [{ id: 1, buyer: { city: "Dubai" }, items: [{ sku: "a" }, { sku: "b" }], tags: ["x", "y"] }, { id: 2, items: [], tags: [] }] };
  it("gives every list item a row of its own and repeats the rest", () => {
    expect(table(orders)).toEqual({
      names: ["id", "buyer.city", "items.sku", "tags"],
      rows: [
        [1, "Dubai", "a", null],
        [1, "Dubai", "b", null],
        [1, "Dubai", null, "x"],
        [1, "Dubai", null, "y"],
        [2, null, null, null],
      ],
    });
  });
  it("follows the other policies exactly", () => {
    expect(table(orders, { arrays: "columns" })).toEqual({ names: ["id", "buyer.city", "items.0.sku", "items.1.sku", "tags.0", "tags.1"], rows: [[1, "Dubai", "a", "b", "x", "y"], [2, null, null, null, null, null]] });
    expect(table(orders, { arrays: "join" })?.rows[0]).toEqual([1, "Dubai", '{"sku":"a"}; {"sku":"b"}', "x; y"]);
    expect(table(orders, { arrays: "text" })?.rows[0]).toEqual([1, "Dubai", '[{"sku":"a"},{"sku":"b"}]', '["x","y"]']);
  });
  it("gives an empty list no column when its items have some", () => {
    expect(table([{ tags: ["a", "b"] }, { tags: [] }], { arrays: "columns" })).toEqual({ names: ["tags.0", "tags.1"], rows: [["a", "b"], [null, null]] });
    expect(table([{ tags: ["a"] }, { tags: "none" }], { arrays: "columns" })!.names).toEqual(["tags.0", "tags"]);
    expect(table([{ tags: [] }], { arrays: "columns" })!.names).toEqual(["tags"]);
  });
  it("handles lists inside lists, plain lists and single records", () => {
    expect(table([{ a: 1, b: [{ c: 2, d: [3, 4] }] }])).toEqual({ names: ["a", "b.c", "b.d"], rows: [[1, 2, 3], [1, 2, 4]] });
    expect(table([1, "x", null])).toEqual({ names: ["value"], rows: [[1], ["x"], [null]] });
    expect(table({ a: { b: true } })).toEqual({ names: ["a.b"], rows: [[true]] });
  });
  it("keeps long numbers exact and never joins two places in one column", () => {
    expect(table('[{"id": 12345678901234567890, "a.b": 1, "a": {"b": 2}}]')).toEqual({ names: ["id", "a.b", "a.b (2)"], rows: [["12345678901234567890", 1, 2]] });
  });
  it("lists what can become a table, and refuses a list that is missing", () => {
    expect(findLists(parseJson(JSON.stringify(orders)))).toEqual([{ pointer: "/orders", count: 2 }]);
    expect(table(orders, { list: "/nope" })).toBeUndefined();
    expect(() => toTable(parseJson(JSON.stringify(orders)), rule, 5)).toThrow("too-many-cells");
  });
});

describe("differences", () => {
  const compare = (first: string, second: string, key: string | null = null) => differences(parseJson(first), parseJson(second), { key }).map(({ kind, path, from, to }) => [kind, path, from, to]);
  it("tells changed values, changed types and missing keys apart", () => {
    expect(compare('{"a":1,"b":"1","c":[1,2],"d":null,"x/y":1}', '{"b":1,"a":1.0,"c":[1,3,4],"e":{"f":1},"x/y":2}')).toEqual([
      ["type", "/b", "1", "1"],
      ["changed", "/c/1", "2", "3"],
      ["onlySecond", "/c/2", "", "4"],
      ["onlyFirst", "/d", "null", ""],
      ["changed", "/x~1y", "1", "2"],
      ["onlySecond", "/e", "", '{"f":1}'],
    ]);
  });
  it("matches list items by a key only when every item has its own", () => {
    const [first, second] = ['[{"id":1,"v":1},{"id":2,"v":2}]', '[{"id":2,"v":2},{"id":1,"v":9}]'];
    expect(compare(first, second, "id")).toEqual([["changed", "/[id=1]/v", "1", "9"]]);
    expect(compare(first, '[{"id":2},{"id":2}]', "id")[0]).toEqual(["changed", "/0/id", "1", "2"]);
  });
  it("sees a change in the last digit of a long number", () => {
    expect(compare("[12345678901234567890]", "[12345678901234567891]")).toHaveLength(1);
    expect(compare("[1e2, 0.10]", "[100, 0.1]")).toEqual([]);
  });
});
