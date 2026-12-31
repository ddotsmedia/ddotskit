import { describe, expect, it } from "vitest";
import { amountOf, cleanTable, summarise } from "./clean.ts";
import type { CleanRule } from "./task.ts";

const rule: CleanRule = { header: true, spaces: true, digits: true, emptyRows: true, emptyColumns: true, letters: "keep", columns: [] };
const words = { count: "Rows", sum: "Sum", average: "Average", least: "Least", most: "Most" };

describe("cleanTable", () => {
  it("takes out extra spaces, unseen marks, empty rows and empty columns", () => {
    const rows = [["name ", "note", "city"], ["  Layla\u00a0 Haddad\u200b", "", "Dubai"], [" ", null, ""], ["Tom", null, "Ajman\u200f"]];
    expect(cleanTable(rows, rule)).toEqual({ rows: [["name", "city"], ["Layla Haddad", "Dubai"], ["Tom", "Ajman"]], facts: { cells: 4, rows: 1, columns: 1 } });
  });
  it("writes Arabic digits as 0 to 9 and leaves codes as text", () => {
    expect(cleanTable([["a"], ["٠٠١٢٣"], ["۴٫۵"], ["١٬٢٥٠"], ["شارع ٧"], [12]], rule)!.rows).toEqual([["a"], ["00123"], ["4.5"], ["1250"], ["شارع 7"], [12]]);
  });
  it("changes letters only in the chosen columns and never in headings", () => {
    const rows = [["Name", "Code"], ["o'neil SMITH", "ab"], ["élodie-anne", "cd"]];
    expect(cleanTable(rows, { ...rule, letters: "title", columns: ["Name"] })!.rows).toEqual([["Name", "Code"], ["O'neil Smith", "ab"], ["Élodie-Anne", "cd"]]);
    expect(cleanTable(rows, { ...rule, letters: "upper", columns: ["City"] })).toBeUndefined();
  });
  it("keeps emoji and line breaks whole", () => {
    expect(cleanTable([["a"], ["👨‍👩‍👧 \r\n  two"]], rule)!.rows[1]).toEqual(["👨‍👩‍👧\ntwo"]);
  });
  it("changes nothing when nothing is asked", () => {
    const rows = [[" a ", null], ["", ""], [" ٣", null]];
    expect(cleanTable(rows, { ...rule, spaces: false, digits: false, emptyRows: false, emptyColumns: false })).toEqual({ rows, facts: { cells: 0, rows: 0, columns: 0 } });
  });
});

describe("summarise", () => {
  const rows = [["city", "item", "price"], ["Dubai", "Lamp", "0.1"], ["Ajman", "Desk", "AED 1,250.50"], ["Dubai ", "Desk", 0.2], ["Dubai", "Lamp", "free"], ["Ajman", "Lamp", null], [null, null, null]];
  it("counts and adds without rounding errors, and says what it could not read", () => {
    expect(summarise(rows, { header: true, by: ["city"], value: "price", measures: ["count", "sum", "average", "least", "most"] }, words)).toEqual({
      rows: [["city", "Rows", "Sum: price", "Average: price", "Least: price", "Most: price"], ["Dubai", 3, 0.3, 0.15, 0.1, 0.2], ["Ajman", 2, 1250.5, 1250.5, 1250.5, 1250.5]],
      skipped: 1,
    });
  });
  it("groups by two columns, and counts alone when no amount is chosen", () => {
    expect(summarise(rows, { header: true, by: ["city", "item"], value: "", measures: ["count", "sum"] }, words)!.rows).toEqual([["city", "item", "Rows"], ["Dubai", "Lamp", 2], ["Ajman", "Desk", 1], ["Dubai", "Desk", 1], ["Ajman", "Lamp", 1]]);
  });
  it("refuses a column that is not there", () => expect(summarise(rows, { header: true, by: ["town"], value: "", measures: ["count"] }, words)).toBeUndefined());
  it("knows amounts from codes and dates", () => {
    expect(["1,250", "$5", "-3.5", "€ 12.00", "12 AED", "007", "2026-01-31", "1,25", "", "5%"].map(amountOf)).toEqual([1250, 5, -3.5, 12, 12, undefined, undefined, undefined, undefined, undefined]);
  });
});
