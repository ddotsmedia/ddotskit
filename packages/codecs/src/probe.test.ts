import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { probeImage } from "./probe.ts";

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../../fixtures/images/${name}`, import.meta.url)));

describe("probeImage", () => {
  it.each([
    ["pack/photo-01.jpg", "image/jpeg", 2000, 1250, false],
    ["edge/turned.jpg", "image/jpeg", 600, 900, false],
    ["edge/clear.png", "image/png", 800, 500, true],
    ["edge/palette-clear.png", "image/png", 800, 500, true],
    ["edge/solid.png", "image/png", 800, 500, false],
    ["edge/lossy.webp", "image/webp", 800, 500, false],
    ["edge/lossless.webp", "image/webp", 800, 500, false],
    ["edge/clear.webp", "image/webp", 800, 500, true],
  ])("reads %s", (name, type, width, height, mayBeTransparent) => {
    expect(probeImage(fixture(name))).toEqual({ type, width, height, mayBeTransparent });
  });

  it("refuses damaged and unrelated files", () => {
    expect(probeImage(fixture("edge/damaged.jpg"))).toBeUndefined();
    expect(probeImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeUndefined();
    expect(probeImage(new Uint8Array())).toBeUndefined();
  });

  it("never throws or hangs on random changes to a real file", () => {
    const original = fixture("edge/turned.jpg").slice(0, 2000);
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.nat(1999), fc.nat(255)), { maxLength: 20 }), fc.nat(2000), (changes, length) => {
        const bytes = original.slice();
        for (const [at, value] of changes) bytes[at] = value;
        probeImage(bytes.slice(0, length));
      }),
      { numRuns: 2000 },
    );
  });
});
