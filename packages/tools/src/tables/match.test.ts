import { describe, expect, it } from "vitest";
import { compareTables, findRepeats, removeRepeats } from "./match.ts";

const matching = { header: true, ignoreCase: false, ignoreSpaces: false };
const table = (text: string) => text.split("\n").map((line) => line.split(","));

describe("compareTables", () => {
  it("passes Demonstration B", () => {
    const left = table("id,value\n001,10\n002,20\n003,30\n004,40\n004,45");
    const right = table("id,value\n001,10\n002,25\n004,40\n005,50");
    const result = compareTables(left, right, { ...matching, keys: ["id"] });
    expect(result.unchanged).toEqual([{ key: ["001"], first: 1, second: 1 }]);
    expect(result.changed).toEqual([{ key: ["002"], first: 2, second: 2, changes: [{ column: "value", from: "20", to: "25", difference: 5 }] }]);
    expect([result.onlyFirst, result.onlySecond]).toEqual([[3], [4]]);
    expect(result.ambiguous).toEqual([{ key: ["004"], first: [4, 5], second: [3] }]);
  });
  it("keeps 001 apart from 1, and matches a number with the same number as text", () => {
    const rule = { ...matching, keys: ["id"] };
    expect(compareTables([["id"], ["001"]], [["id"], [1]], rule)).toMatchObject({ onlyFirst: [1], onlySecond: [1], unchanged: [] });
    expect(compareTables([["id", "n"], ["1", "10.0"]], [["id", "n"], [1, 10]], rule).unchanged).toHaveLength(1);
  });
  it("uses several keys that cannot run into each other, and any column order", () => {
    const result = compareTables(table("a,b,v\nx,yz,1\nxy,z,2"), table("v,b,a\n2,z,xy\n1,yz,x"), { ...matching, keys: ["a", "b"] });
    expect(result.unchanged).toHaveLength(2);
  });
  it("names missing columns and treats case and spaces as asked", () => {
    expect(compareTables(table("a\n1"), table("b\n1"), { ...matching, keys: ["a"] }).missing).toEqual(["a"]);
    expect(compareTables(table("a,v\nX, y  z"), table("a,v\nx ,Y z"), { header: true, ignoreCase: true, ignoreSpaces: true, keys: [] }).unchanged).toHaveLength(1);
  });
});

describe("repeated rows", () => {
  const rows = table("mail,name\na,1\nb,2\na,3\n,\n,\na,1");
  const rule = { ...matching, columns: ["mail"], keep: "first" as const };
  it("groups by the chosen columns and never by empty lines", () => {
    expect(findRepeats(rows, rule).groups).toEqual([[1, 3, 6]]);
    expect(findRepeats(rows, { ...rule, keep: "last" }).groups).toEqual([[6, 1, 3]]);
    expect(findRepeats(rows, { ...rule, columns: [] }).groups).toEqual([[1, 6]]);
    expect(findRepeats(rows, { ...rule, columns: ["phone"] })).toEqual({ groups: [], missing: ["phone"] });
  });
  it("keeps rows that the person decided to keep, and lists the others", () => {
    const { rows: left, removed } = removeRepeats(rows, rule, [3]);
    expect(left.map(([, name]) => name)).toEqual(["name", "1", "2", "3", "", ""]);
    expect(removed).toEqual([{ row: 6, cells: ["a", "1"] }]);
  });
});
