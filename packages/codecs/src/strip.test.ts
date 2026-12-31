import { expect, it } from "vitest";
import { withoutNotes } from "./strip.ts";

const read = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];
const segment = (marker: number, ...data: number[]) => [0xff, marker, 0, data.length + 2, ...data];
const chunk = (name: string, ...data: number[]) => [0, 0, 0, data.length, ...new TextEncoder().encode(name), ...data, 9, 9, 9, 9];

it("removes Exif, IPTC and comments from a JPEG and keeps its colour profile and picture", async () => {
  const kept = [segment(0xe0, 1), segment(0xe2, 2, 2), segment(0xdb, 3)];
  const picture = [...segment(0xda, 4), 0xff, 0xe1, 0, 9, 0xff, 0xd9];
  const bytes = [0xff, 0xd8, ...kept[0]!, ...segment(0xe1, 7, 7), ...kept[1]!, ...segment(0xed, 7), ...segment(0xfe, 7), ...kept[2]!, ...picture];
  expect(await read(withoutNotes(new Uint8Array(bytes), "image/jpeg"))).toEqual([0xff, 0xd8, ...kept.flat(), ...picture]);
});

it("removes notes from a PNG and keeps everything else", async () => {
  const kept = [chunk("IHDR", 1, 2), chunk("iCCP", 3), chunk("IDAT", 4, 5, 6), chunk("IEND")];
  const bytes = [1, 2, 3, 4, 5, 6, 7, 8, ...kept[0]!, ...chunk("eXIf", 7), ...kept[1]!, ...chunk("tEXt", 7, 7), ...kept[2]!, ...kept[3]!];
  expect(await read(withoutNotes(new Uint8Array(bytes), "image/png"))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, ...kept.flat()]);
});
