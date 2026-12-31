import { expect, it } from "vitest";
import { adjustPixels, type Adjustment } from "./adjust.ts";

const none: Adjustment = { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };
const run = (pixel: number[], change: Partial<Adjustment>) => {
  const pixels = new Uint8ClampedArray(pixel);
  adjustPixels(pixels, { ...none, ...change });
  return [...pixels];
};

it("changes nothing at zero, for every value", () => {
  for (let value = 0; value < 256; value++) expect(run([value, 255 - value, 7, value], {})).toEqual([value, 255 - value, 7, value]);
});
it("makes greys, light, contrast and warmth, and leaves transparency alone", () => {
  const [r, g, b, a] = run([200, 40, 90, 13], { saturation: -100 });
  expect([r, g, b, a]).toEqual([r, r, r, 13]);
  expect(run([100, 100, 100, 255], { brightness: 40 })[0]).toBeGreaterThan(130);
  expect(run([100, 100, 100, 255], { brightness: -40 })[0]).toBeLessThan(70);
  expect(run([0, 0, 0, 255, 255, 255, 255, 255], { brightness: 100 })).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  const [dark, , , , light] = run([90, 90, 90, 255, 170, 170, 170, 255], { contrast: 50 });
  expect(light! - dark!).toBeGreaterThan(100);
  const warm = run([128, 128, 128, 255], { warmth: 60 });
  expect(warm[0]).toBeGreaterThan(warm[2]!);
});
