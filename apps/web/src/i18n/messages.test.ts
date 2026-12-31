import { describe, expect, it } from "vitest";
import { ar } from "./ar.ts";
import { en } from "./en.ts";
import { formatBytes, formatMessage } from "./index.ts";

type Tree = string | { [key: string]: Tree };
const isForms = (tree: Tree) => typeof tree === "object" && "other" in tree && typeof tree.other === "string";
const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();

function compare(source: Tree, translated: Tree, at: string) {
  if (typeof source === "string") {
    expect(placeholders(translated as string), at).toEqual(placeholders(source));
    return;
  }
  if (isForms(source)) {
    expect(Object.keys(translated).sort(), at).toEqual(["few", "many", "one", "other", "two", "zero"]);
    expect(placeholders((translated as { other: string }).other), at).toEqual(placeholders((source as { other: string }).other));
    return;
  }
  expect(Object.keys(translated), at).toEqual(Object.keys(source));
  for (const key of Object.keys(source)) compare(source[key]!, (translated as Record<string, Tree>)[key]!, `${at}.${key}`);
}

describe("messages", () => {
  it("covers every message and placeholder in Arabic", () => compare(en as unknown as Tree, ar as unknown as Tree, "messages"));

  it("chooses the right plural form", () => {
    expect([1, 2, 3, 11, 100].map((count) => formatMessage("ar", ar.counts.images, { count }))).toEqual(["صورة واحدة", "صورتان", "3 صور", "11 صورة", "100 صورة"]);
    expect([1, 2].map((count) => formatMessage("en", en.counts.images, { count }))).toEqual(["1 image", "2 images"]);
  });

  it("writes sizes in decimal units", () => {
    expect([999, 31_400, 4_120_000].map((bytes) => formatBytes("en", bytes))).toEqual(["999 bytes", "31 kB", "4.1 MB"]);
  });
});
