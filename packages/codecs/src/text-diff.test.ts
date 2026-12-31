import { describe, expect, it } from "vitest";
import { compareTexts, linesOf } from "./text-diff.ts";

const exact = { ignoreCase: false, ignoreSpaces: false };
const short = (first: string, second: string, rule = exact) =>
  compareTexts(first, second, rule).map((change) => (change.kind === "same" ? ` ${change.text}` : `${change.kind === "added" ? "+" : "-"}${change.parts.map(({ text }) => text).join("")}`));

describe("compareTexts", () => {
  it("finds added, removed and equal lines", () => {
    expect(short("a\nb\nc\nd", "a\nc\nx\nd")).toEqual([" a", "-b", " c", "+x", " d"]);
    expect(short("", "a\nb")).toEqual(["+a", "+b"]);
    expect(short("a", "")).toEqual(["-a"]);
    expect(short("same\r\ntext\n", "same\ntext")).toEqual([" same", " text"]);
  });
  it("marks the words that changed", () => {
    const [removed, added] = compareTexts("The lamp costs 195 dirhams", "The lamp costs 210 dirhams", exact);
    expect(removed).toEqual({ kind: "removed", first: 1, parts: [{ text: "The lamp costs ", changed: false }, { text: "195", changed: true }, { text: " dirhams", changed: false }] });
    expect(added).toMatchObject({ second: 1, parts: [{}, { text: "210", changed: true }, {}] });
  });
  it("can ignore case and spaces", () => {
    expect(short("Hello  World", "hello world")).toHaveLength(2);
    expect(short("Hello  World", " hello world", { ignoreCase: true, ignoreSpaces: true })).toEqual([" " + " hello world"]);
  });
  it("always rebuilds both texts, with the fewest changes, for random texts", () => {
    let seed = 7;
    const random = (most: number) => (seed = (seed * 48271) % 2147483647) % most;
    for (let round = 0; round < 400; round++) {
      const [first, second] = [0, 1].map(() => Array.from({ length: random(9) + 1 }, () => "abc"[random(3)]!)) as [string[], string[]];
      const changes = compareTexts(first.join("\n"), second.join("\n"), exact);
      const text = (kind: "removed" | "added") => changes.flatMap((change) => (change.kind === "same" ? [change.text] : change.kind === kind ? [change.parts.map((part) => part.text).join("")] : []));
      expect(text("removed")).toEqual(first);
      expect(text("added")).toEqual(second);
      expect(changes.filter(({ kind }) => kind === "same")).toHaveLength(longest(first, second));
      for (const change of changes) if (change.kind === "same") expect(first[change.first - 1]).toBe(second[change.second - 1]);
    }
  });
  it("stays quick for long texts without anything in common", () => {
    const text = (sign: string) => Array.from({ length: 20_000 }, (_, at) => `${sign}${at}`).join("\n");
    expect(compareTexts(text("a"), text("b"), exact)).toHaveLength(40_000);
  }, 5000);
  it("counts lines the way editors do", () => expect([linesOf(""), linesOf("a\n"), linesOf("a\n\n")]).toEqual([[], ["a"], ["a", ""]]));
});

/** The textbook table, slow and simple. */
function longest(first: string[], second: string[]): number {
  const table = Array.from({ length: first.length + 1 }, () => Array<number>(second.length + 1).fill(0));
  first.forEach((a, i) => second.forEach((b, j) => (table[i + 1]![j + 1] = a === b ? table[i]![j]! + 1 : Math.max(table[i]![j + 1]!, table[i + 1]![j]!))));
  return table[first.length]![second.length]!;
}
