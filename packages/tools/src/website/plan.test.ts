import { decodeRecipe, encodeRecipe } from "@ddotskit/engine";
import { describe, expect, it } from "vitest";
import { buildManifest } from "../runtime/manifest.ts";
import { planMemory } from "../runtime/memory.ts";
import type { ReadySource } from "../runtime/workflow.ts";
import { planPack } from "./plan.ts";
import { defaultPackSettings as settings, fromRecipe, toRecipe } from "./settings.ts";

const source = (id: string, width: number, fileName = `${id}.jpg`): ReadySource => ({
  id,
  path: fileName,
  type: "image/jpeg",
  bytes: 100,
  modified: 0,
  image: { type: "image/jpeg", width, height: (width * 5) / 8, mayBeTransparent: false },
});
const demonstrationA = [
  ...Array.from({ length: 10 }, (_, at) => source(`wide-${at}`, 2000)),
  ...Array.from({ length: 6 }, (_, at) => source(`middle-${at}`, 1200)),
  ...Array.from({ length: 4 }, (_, at) => source(`narrow-${at}`, 640)),
];

describe("planPack", () => {
  it("plans the 46 images of Demonstration A", () => {
    const { outputs } = planPack(demonstrationA, settings);
    expect([480, 960, 1600].map((width) => outputs.filter((output) => output.width === width).length)).toEqual([20, 16, 10]);
  });

  it("keeps names unique for repeated file names and patterns without a width", () => {
    const sources = [source("a", 2000, "chair.jpg"), source("b", 2000, "chair.png"), source("c", 2000, "Chair-2.jpg")];
    const names = (pattern: string) => planPack(sources, { ...settings, pattern }).outputs.map(({ name }) => name);
    expect(names("{base}-{width}").slice(0, 4)).toEqual(["chair-480.webp", "chair-960.webp", "chair-1600.webp", "chair-3-480.webp"]);
    expect(new Set(names("same").map((name) => name.toLowerCase())).size).toBe(9);
  });

  it("reports photographs smaller than every width, and enlarges only on request", () => {
    expect(planPack([source("tiny", 300)], settings)).toEqual({ outputs: [], problems: [{ sourceId: "tiny", reason: "too-small" }] });
    expect(planPack([source("tiny", 300)], { ...settings, enlarge: true }).outputs).toHaveLength(3);
  });

  it("keeps at least one pixel of height for a very wide image", () => {
    const strip = { ...source("strip", 4000), image: { type: "image/png", width: 4000, height: 1, mayBeTransparent: false } as const };
    expect(planPack([strip], settings).outputs.every(({ height }) => height === 1)).toBe(true);
  });
});

describe("planMemory", () => {
  it("uses one worker on phones and never more than the memory budget allows", () => {
    const large = Array<number>(20).fill(50_000_000);
    expect(planMemory(large, { cores: 8, phone: true }).workers).toBe(1);
    expect(planMemory(large, { cores: 8, phone: false }).workers).toBe(2);
    expect(planMemory(Array<number>(20).fill(2_500_000), { cores: 8, phone: false }).workers).toBe(3);
    expect(planMemory([], { cores: 1, phone: false }).workers).toBe(1);
  });
});

describe("recipes", () => {
  it("returns the same settings after sharing", () => {
    const shared = decodeRecipe(encodeRecipe(toRecipe("id", "Shop", settings)));
    expect(shared.ok && fromRecipe(shared.recipe)).toEqual(settings);
  });

  it("refuses steps it cannot run exactly", () => {
    const recipe = toRecipe("id", "Shop", settings);
    expect(fromRecipe({ ...recipe, steps: recipe.steps.slice(0, 3) })).toBeUndefined();
    expect(fromRecipe({ ...recipe, steps: recipe.steps.map((step) => ({ ...step, toolVersion: 2 })) })).toBeUndefined();
    expect(fromRecipe(toRecipe("id", "Shop", { ...settings, pattern: "{secret}" }))).toBeUndefined();
  });
});

it("writes a manifest whose totals match its files", () => {
  const { outputs } = planPack([source("a", 2000)], settings);
  const files = outputs.map((output, at) => ({ output, sourceName: "a.jpg", result: { content: new Blob(["x".repeat(100 + at)]), width: output.width!, height: output.height! } }));
  const { name, text } = buildManifest({ recipe: toRecipe("id", "Shop", settings), files, failed: [], leftOut: [] });
  const manifest = JSON.parse(text);
  expect(name).toBe("manifest.json");
  expect(manifest.totals).toEqual({ files: 3, bytes: 303 });
  expect(manifest.files[0]).toEqual({ name: "a-480.webp", source: "a.jpg", type: "image/webp", width: 480, height: 300, bytes: 100 });
  const own = { output: { ...outputs[0]!, name: "manifest.json" }, sourceName: "manifest.json", result: { content: new Blob([]) } };
  expect(buildManifest({ recipe: toRecipe("id", "Shop", settings), files: [own], failed: [], leftOut: [] }).name).toBe("manifest-2.json");
});
