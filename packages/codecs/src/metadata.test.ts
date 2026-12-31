import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readMetadata, withoutMetadata } from "./metadata.ts";
import { probeImage, type ImageType } from "./probe.ts";

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../../fixtures/images/edge/${name}`, import.meta.url)));
const read = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const notes = [["notes.jpg", "image/jpeg"], ["notes.png", "image/png"], ["notes.webp", "image/webp"]] as const satisfies [string, ImageType][];

describe("details in pictures", () => {
  it.each(notes)("reads what %s tells", (name, type) => {
    const { place, blocks, ...facts } = readMetadata(fixture(name), type);
    expect(facts).toMatchObject({ taken: "2026-01-15 09:30", camera: "Dots Camera 7", serial: "SN-0042", author: "Sample Person" });
    expect(place!.latitude).toBeCloseTo(-25.2, 3);
    expect(place!.longitude).toBeCloseTo(55.27, 3);
    expect(blocks.map((block) => block.name)).toContain("exif");
  });
  it.each(notes)("takes everything out of %s but the turn", async (name, type) => {
    const original = fixture(name);
    const clean = await read(withoutMetadata(original, type));
    expect(readMetadata(clean, type)).toEqual({ blocks: [] });
    expect(probeImage(clean)).toEqual(probeImage(original));
    const text = Buffer.from(clean).toString("latin1");
    for (const secret of ["Dots Camera", "SN-0042", "Sample Person", "secret comment", "after the end"]) expect(text).not.toContain(secret);
    expect(await read(withoutMetadata(clean, type))).toEqual(clean);
  });
  it("says that a plain picture tells nothing", () => {
    expect(readMetadata(fixture("solid.png"), "image/png").blocks).toEqual([]);
    expect(readMetadata(fixture("turned.jpg"), "image/jpeg").blocks.map(({ name }) => name)).not.toContain("xmp");
  });
  it("only ever refuses a damaged file, and never hangs", () => {
    fc.assert(
      fc.property(fc.constantFrom(...notes), fc.array(fc.tuple(fc.nat(1200), fc.nat(255)), { maxLength: 20 }), fc.nat(6000), ([name, type], changes, length) => {
        const bytes = fixture(name).slice(0, 12 + length);
        for (const [at, value] of changes) if (at < bytes.length) bytes[at] = value;
        for (const work of [readMetadata, withoutMetadata]) {
          try {
            work(bytes, type);
          } catch (error) {
            if (!(error instanceof RangeError)) throw error;
          }
        }
      }),
      { numRuns: 1500 },
    );
  });
});
