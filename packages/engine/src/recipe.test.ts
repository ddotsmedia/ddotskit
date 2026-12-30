import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decodeRecipe, encodeRecipe, readRecipe, type Recipe } from "./index.ts";

const recipe: Recipe = {
  schemaVersion: 1,
  id: "website-pack",
  name: "صور الموقع · വെബ്സൈറ്റ്",
  steps: [
    { toolId: "I01", toolVersion: 1, settings: { widths: [480, 960, 1600], enlarge: false } },
    { toolId: "I03", toolVersion: 1, settings: { format: "webp", quality: 82 } },
    { toolId: "F01", toolVersion: 1, settings: { pattern: "{base}-{width}" } },
  ],
};
const withSetting = (value: unknown) => ({ ...recipe, steps: [{ toolId: "I01", toolVersion: 1, settings: { value } }] });

describe("recipe", () => {
  it("survives sharing, including Arabic and Malayalam names", () => {
    expect(decodeRecipe(encodeRecipe(recipe))).toEqual({ ok: true, recipe });
    expect(encodeRecipe(recipe)).toMatch(/^[\w-]+$/);
  });

  it.each(["https://example.com/a", "blob:abc", "data:text/plain,hi", "C:\\Users\\me", "/home/me/a.png", "~/a.png", "x".repeat(501), { nested: 1 }])(
    "refuses %j as a setting",
    (value) => expect(readRecipe(withSetting(value))).toEqual({ ok: false, reason: "invalid" }),
  );

  it("refuses unknown fields, so file data cannot travel along", () => {
    expect(readRecipe({ ...recipe, files: ["a.png"] })).toEqual({ ok: false, reason: "invalid" });
  });

  it("explains a recipe from a newer version", () => {
    expect(readRecipe({ ...recipe, schemaVersion: 2 })).toEqual({ ok: false, reason: "newer-version" });
  });

  it("migrates an older recipe and hands back the original", () => {
    const old = { schemaVersion: 0, id: recipe.id, title: recipe.name, steps: recipe.steps };
    const result = readRecipe(old, { 0: ({ title, ...rest }) => ({ ...rest, name: title }) });
    expect(result).toEqual({ ok: true, recipe, previous: old });
    expect(readRecipe(old)).toEqual({ ok: false, reason: "invalid" });
  });

  it("never throws on damaged links", () => {
    fc.assert(fc.property(fc.string(), (text) => { expect(decodeRecipe(text).ok).toBe(false); }));
  });
});
