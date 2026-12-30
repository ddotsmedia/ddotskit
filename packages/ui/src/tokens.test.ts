import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const block = (start: number) =>
  Object.fromEntries([...css.slice(start, css.indexOf("}", start)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((match) => [match[1], match[2]]));
const light = block(css.indexOf(":root {"));
const dark = { ...light, ...block(css.indexOf('[data-theme="dark"]')) };

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

// WCAG 2.2 AA: 4.5 for text, 3 for controls and meaningful shapes.
const pairs: [string, string, number][] = [
  ...["ink", "ink-soft", "action"].flatMap((name): [string, string, number][] => [[name, "canvas", 4.5], [name, "surface", 4.5]]),
  ["on-action", "action", 4.5],
  ...["control", "dot-checked", "dot-failed"].flatMap((name): [string, string, number][] => [[name, "canvas", 3], [name, "surface", 3]]),
];

describe.each([["light", light], ["dark", dark]])("%s theme", (_, theme) => {
  it.each(pairs)("%s on %s reaches %d:1", (front, back, minimum) => {
    expect(contrast(theme[front]!, theme[back]!)).toBeGreaterThanOrEqual(minimum);
  });
});
