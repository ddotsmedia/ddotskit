import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyPattern, baseName, safeName, uniqueNames, unknownTokens } from "./index.ts";

describe("safeName", () => {
  it.each([
    ["../../etc/passwd", "-..-etc-passwd"],
    ["a:b*c?.d", "a-b-c-.d"],
    ["CON", "CON-file"],
    ["photo\u202egnp.exe", "photognp.exe"],
    ["  . ", "file"],
    ["صورة ١", "صورة ١"],
    ["മലയാളം", "മലയാളം"],
  ])("turns %j into %j", (text, expected) => expect(safeName(text)).toBe(expected));

  it("never leaves a path, whatever the input", () => {
    fc.assert(
      fc.property(fc.string({ unit: "binary" }), (text) => {
        const name = safeName(text);
        expect(name).not.toMatch(/[/\\]|^\.|\.$/);
        expect(name.length).toBeGreaterThan(0);
      }),
    );
  });
});

describe("uniqueNames", () => {
  it("numbers repeats without taking a name another file already has", () => {
    expect(uniqueNames(["chair", "chair", "chair-2", "Chair"])).toEqual(["chair", "chair-3", "chair-2", "Chair-4"]);
  });

  it("always returns different names, ignoring letter case", () => {
    fc.assert(
      fc.property(fc.array(fc.stringMatching(/^[aAbB](-[23])?$/), { maxLength: 30 }), (names) => {
        const result = uniqueNames(names);
        expect(new Set(result.map((name) => name.toLowerCase())).size).toBe(names.length);
      }),
    );
  });
});

describe("patterns", () => {
  it("fills in tokens and reports unknown ones", () => {
    const values = { base: baseName("shots/chair.front.JPG"), width: 960, height: 640, format: "webp", index: 1 };
    expect(applyPattern("{base}-{width}", values)).toBe("chair.front-960");
    expect(applyPattern("{base}/{width}", values)).toBe("chair.front-960");
    expect(unknownTokens("{base}-{size}")).toEqual(["size"]);
  });
});
