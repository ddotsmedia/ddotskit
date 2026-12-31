import { toHex, toOklab } from "./colour.ts";

export interface Swatch {
  hex: string;
  /** Share of the picture that is closest to this colour, from 0 to 1. */
  share: number;
}

interface Bin {
  lab: [number, number, number];
  weight: number;
  /** The most common exact colour in the bin. */
  colour: number;
  most: number;
}

const distance = (a: readonly number[], b: readonly number[]) => (a[0]! - b[0]!) ** 2 + (a[1]! - b[1]!) ** 2 + (a[2]! - b[2]!) ** 2;
const rgbOf = (colour: number) => ({ r: colour >> 16, g: (colour >> 8) & 255, b: colour & 255 });
/** Closer colours than this look like one. */
const tooClose = 0.045 ** 2;

/**
 * Finds the main colours of a picture. Always gives the same answer for the same pixels, and returns
 * colours that really occur in it, so a logo's exact brand colour comes back unchanged.
 */
export function findPalette(pixels: Uint8ClampedArray, count: number): Swatch[] {
  const exact = new Map<number, number>();
  for (let at = 0; at < pixels.length; at += 4) {
    // Parts that are mostly see-through have no colour of their own.
    if (pixels[at + 3]! < 128) continue;
    const colour = (pixels[at]! << 16) | (pixels[at + 1]! << 8) | pixels[at + 2]!;
    exact.set(colour, (exact.get(colour) ?? 0) + 1);
  }
  const bins = new Map<number, Bin>();
  let total = 0;
  for (const [colour, weight] of exact) {
    total += weight;
    const key = ((colour >> 19) << 10) | (((colour >> 11) & 31) << 5) | ((colour >> 3) & 31);
    const lab = toOklab(rgbOf(colour));
    const bin = bins.get(key);
    if (!bin) {
      bins.set(key, { lab: lab.map((value) => value * weight) as Bin["lab"], weight, colour, most: weight });
      continue;
    }
    bin.weight += weight;
    for (const axis of [0, 1, 2] as const) bin.lab[axis] += lab[axis] * weight;
    if (weight > bin.most || (weight === bin.most && colour < bin.colour)) {
      bin.colour = colour;
      bin.most = weight;
    }
  }
  const all = [...bins.values()].map((bin) => ({ ...bin, lab: bin.lab.map((value) => value / bin.weight) as Bin["lab"] })).sort((a, b) => b.weight - a.weight || a.colour - b.colour);
  if (all.length === 0) return [];

  // Starts from colours that are both common and unlike the ones already chosen.
  const centres = [all[0]!.lab];
  const nearest = all.map((bin) => distance(bin.lab, centres[0]!));
  while (centres.length < count) {
    let best = -1;
    let score = 0;
    all.forEach((bin, at) => {
      const own = nearest[at]! * Math.sqrt(bin.weight);
      if (nearest[at]! > tooClose && own > score) [best, score] = [at, own];
    });
    if (best < 0) break;
    const centre = all[best]!.lab;
    centres.push(centre);
    all.forEach((bin, at) => (nearest[at] = Math.min(nearest[at]!, distance(bin.lab, centre))));
  }
  const closest = (lab: readonly number[]) => centres.reduce((best, centre, at) => (distance(lab, centre) < distance(lab, centres[best]!) ? at : best), 0);
  for (let round = 0; round < 12; round++) {
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (const { lab, weight } of all) {
      const sum = sums[closest(lab)]!;
      for (const axis of [0, 1, 2] as const) sum[axis]! += lab[axis] * weight;
      sum[3]! += weight;
    }
    sums.forEach(([l, a, b, weight], at) => weight! > 0 && (centres[at] = [l! / weight!, a! / weight!, b! / weight!]));
  }

  const groups = centres.map((): Bin[] => []);
  for (const bin of all) groups[closest(bin.lab)]!.push(bin);
  return groups
    .flatMap((group, at) => {
      if (group.length === 0) return [];
      const weight = group.reduce((sum, bin) => sum + bin.weight, 0);
      // Common and central. In a flat drawing this is the exact colour, in a photograph a typical one.
      const pick = group.reduce((best, bin) => (value(bin) > value(best) ? bin : best));
      function value(bin: Bin) {
        return bin.most / (0.0004 + distance(bin.lab, centres[at]!));
      }
      return [{ hex: toHex(rgbOf(pick.colour)), share: weight / total }];
    })
    .sort((a, b) => b.share - a.share);
}
