import { describe, expect, it } from "vitest";
import { createRegistry, manifestSchema, type ManifestData } from "./index.ts";

const tool = (over: Partial<ManifestData> = {}) =>
  manifestSchema.parse({
    id: "I01",
    version: 1,
    slug: "resize-image",
    studio: "image",
    acceptedTypes: ["image/*"],
    outputTypes: ["image/webp"],
    mode: "on-device",
    limits: { maxFiles: 10, maxBytesPerFile: 1000 },
    capabilities: ["batch"],
    ...over,
  });

describe("manifestSchema", () => {
  it.each([
    ["an unsafe slug", { slug: "Resize Image" }],
    ["a missing limit", { limits: { maxFiles: 0, maxBytesPerFile: 1 } }],
    ["no accepted type", { acceptedTypes: [] }],
    ["a remote mode", { mode: "remote" as never }],
  ])("refuses %s", (_, over) => {
    expect(() => tool(over)).toThrow();
  });
});

describe("createRegistry", () => {
  const resize = tool();
  const zip = tool({ id: "F03", slug: "create-zip", studio: "files", acceptedTypes: ["image/webp", "text/csv"], outputTypes: ["application/zip"] });
  const registry = createRegistry([resize, zip]);

  it("refuses duplicate ids and slugs", () => {
    expect(() => createRegistry([resize, tool({ slug: "other" })])).toThrow(/share the id/);
    expect(() => createRegistry([resize, tool({ id: "I02" })])).toThrow(/share the slug/);
  });

  it("offers only tools that accept every file", () => {
    expect(registry.accepting(["image/webp", "image/png"])).toEqual([resize]);
    expect(registry.accepting(["image/webp"])).toEqual([resize, zip]);
    expect(registry.accepting(["video/mp4"])).toEqual([]);
    expect(registry.accepting([])).toEqual([]);
  });

  it("finds tools that can continue from a result", () => {
    expect(registry.continuations(resize)).toEqual([zip]);
    expect(registry.continuations(zip)).toEqual([]);
    const rename = tool({ id: "F01", slug: "rename", acceptedTypes: ["*/*"], outputTypes: ["*/*"] });
    expect(createRegistry([resize, zip, rename]).continuations(zip)).toEqual([rename]);
    expect(createRegistry([resize, zip, rename]).continuations(rename)).toEqual([]);
  });
});
