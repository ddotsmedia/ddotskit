import { describe, expect, it } from "vitest";
import type { ReadySource } from "../runtime/workflow.ts";
import { boardPages, mergePdfTool, movePages, reorderPdfTool, rotatePdfTool, splitPdfTool } from "./index.ts";
import { readRanges } from "./ranges.ts";

const pdf = (id: string, count: number): ReadySource => ({ id, path: `${id}.pdf`, type: "application/pdf", bytes: 1, modified: 0, pdf: { pages: Array(count).fill({ width: 1, height: 1 }), signed: false, form: false, secured: false } });
const names = (pages: { source: string; page: number }[]) => pages.map(({ source, page }) => `${source}${page + 1}`);

describe("the page board", () => {
  const pages = boardPages([pdf("a", 2), pdf("b", 1)], undefined);
  const [a1, a2, b1] = pages as [never, never, never];
  it("moves pages one step, together, and in front of another page", () => {
    expect(names(movePages(pages, new Set([b1]), "earlier"))).toEqual(["a1", "b1", "a2"]);
    expect(names(movePages(pages, new Set([a1]), "later"))).toEqual(["a2", "a1", "b1"]);
    expect(names(movePages(pages, new Set([a1, b1]), "earlier"))).toEqual(["a1", "b1", "a2"]);
    expect(names(movePages(pages, new Set([a1, a2]), 3))).toEqual(["b1", "a1", "a2"]);
    expect(names(movePages(pages, new Set([b1]), "later"))).toEqual(["a1", "a2", "b1"]);
  });
  it("adds new files at the end, and does not bring removed pages back", () => {
    const board = { seen: ["a", "b"], pages: [{ source: "b", page: 0, turn: 0 }] };
    expect(names(boardPages([pdf("a", 2), pdf("b", 1), pdf("c", 1)], board))).toEqual(["b1", "c1"]);
    expect(names(boardPages([pdf("a", 2)], board))).toEqual([]);
  });
});

it("merge counts its files in the order of their pages", () => {
  const board = { seen: ["a", "b"], pages: [{ source: "b", page: 0, turn: 0 }, { source: "a", page: 1, turn: 90 }] };
  expect(mergePdfTool.plan([pdf("a", 2), pdf("b", 1)], {}, { board }).outputs).toMatchObject([{ name: "merged.pdf", inputs: ["b", "a"], task: { pages: [{ input: 0, page: 0, turn: 0 }, { input: 1, page: 1, turn: 90 }] } }]);
});

it("split names every part by its pages and refuses pages that do not exist", () => {
  const by = (settings: object, count = 12) => splitPdfTool.plan([pdf("a", count)], { ...splitPdfTool.defaults, ...settings }, {});
  expect(by({ by: "count", count: 5 }).outputs.map(({ name }) => name)).toEqual(["a-01-05.pdf", "a-06-10.pdf", "a-11-12.pdf"]);
  expect(by({ by: "page" }, 2).outputs.map(({ name }) => name)).toEqual(["a-1.pdf", "a-2.pdf"]);
  expect(by({ by: "ranges", ranges: "1-3, 5, 11-" }).outputs.map(({ name }) => name)).toEqual(["a-01-03.pdf", "a-05.pdf", "a-11-12.pdf"]);
  expect(by({ by: "ranges", ranges: "1-13" })).toEqual({ outputs: [], problems: [{ sourceId: "a", reason: "page-range" }] });
  expect(splitPdfTool.settingsSchema.safeParse({ ...splitPdfTool.defaults, ranges: "3-1" }).success).toBe(false);
});

it("reads page ranges in Latin and Arabic digits", () => {
  expect(readRanges("٢-٣، ٥", 9)).toEqual([{ from: 2, to: 3 }, { from: 5, to: 5 }]);
  expect(readRanges("8-", 5)).toBe("outside");
  for (const text of ["", "0", "a", "1,,2", "1-2-3", "-3"]) expect(readRanges(text, 9)).toBeUndefined();
});

it("rotate makes copies only of files with a turned page, and reorder takes one file", () => {
  const board = { seen: ["a", "b"], pages: [{ source: "a", page: 0, turn: 0 }, { source: "b", page: 0, turn: 180 }] };
  expect(rotatePdfTool.plan([pdf("a", 1), pdf("b", 1)], {}, { board }).outputs.map(({ name }) => name)).toEqual(["b-rotated.pdf"]);
  expect(reorderPdfTool.plan([pdf("a", 3)], {}, {}).outputs[0]?.name).toBe("a-reordered.pdf");
  expect(reorderPdfTool.limits.maxFiles).toBe(1);
});
