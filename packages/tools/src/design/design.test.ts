import { contrast, contrastText, fromOklch, nearestPassing, parseColour, toOklch, hslText } from "@ddotskit/codecs/colour";
import { findPalette } from "@ddotskit/codecs/palette";
import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { checkContrast, colourScale, faviconTool, frameArea, middle, moveFrame, paletteText, scaleText, socialSizeIds, socialSizes, socialTool } from "./index.ts";

const hex = fc.integer({ min: 0, max: 0xffffff }).map((value) => `#${value.toString(16).padStart(6, "0")}`);

describe("contrast", () => {
  it("matches published ratios and never rounds up", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 10);
    expect(contrastText(contrast("#777777", "#ffffff"))).toBe("4.47");
    expect(contrastText(contrast("#767676", "#ffffff"))).toBe("4.54");
    expect(contrastText(4.4999)).toBe("4.49");
    expect(checkContrast({ text: "#777777", background: "#ffffff" }).rules.map(({ passes }) => passes)).toEqual([false, true, false, false, true]);
  });
  it("suggests only colours that pass", () => {
    fc.assert(
      fc.property(hex, hex, fc.constantFrom(3, 4.5, 7), (colour, against, ratio) => {
        const found = nearestPassing(colour, against, ratio);
        if (found !== undefined) expect(contrast(found, against)).toBeGreaterThanOrEqual(ratio);
        // Black or white always reaches 4.5.
        else expect(ratio).toBe(7);
      }),
    );
    expect(nearestPassing("#777777", "#ffffff", 4.5)).toBe("#767676");
  });
});

describe("colours", () => {
  it("reads the ways people write them, and nothing see-through", () => {
    expect(["#FFF", "6042de", " rgb(96, 66, 222) ", "rgb(96 66 222 / 100%)", "hsl(120 100% 50%)", "rgba(1,2,3,1)"].map(parseColour)).toEqual(["#ffffff", "#6042de", "#6042de", "#6042de", "#00ff00", "#010203"]);
    expect(["", "#12", "#12345", "red", "rgb(1,2)", "rgb(300,0,0)", "rgba(1,2,3,.5)", "hsl(1 200% 1%)"].map(parseColour)).toEqual(Array(8).fill(undefined));
  });
  it("returns from its other forms", () => {
    fc.assert(fc.property(hex, (colour) => void expect(fromOklch(toOklch(colour))).toBe(colour)));
    expect(hslText("#00ff00")).toBe("hsl(120 100% 50%)");
    expect(hslText("#808080")).toBe("hsl(0 0% 50%)");
  });
});

describe("palette", () => {
  const pixels = (...parts: [number, number, number, number, number][]) => new Uint8ClampedArray(parts.flatMap(([count, ...colour]) => Array.from({ length: count }, () => colour).flat()));
  it("returns the exact colours of a flat drawing with their shares", () => {
    expect(findPalette(pixels([60, 96, 66, 222, 255], [30, 137, 255, 222, 255], [10, 23, 22, 54, 255], [100, 1, 2, 3, 0]), 6)).toEqual([
      { hex: "#6042de", share: 0.6 },
      { hex: "#89ffde", share: 0.3 },
      { hex: "#171636", share: 0.1 },
    ]);
    expect(findPalette(pixels([5, 0, 0, 0, 0]), 6)).toEqual([]);
  });
  it("writes CSS and JSON", () => {
    expect(paletteText([{ hex: "#6042de", share: 1 }], "css")).toBe(":root {\n  --colour-1: #6042de;\n}\n");
    expect(JSON.parse(paletteText([{ hex: "#6042de", share: 1 }], "json"))).toEqual([{ hex: "#6042de", rgb: "rgb(96 66 222)", hsl: "hsl(252 70% 56%)", share: 1 }]);
  });
});

describe("social sizes", () => {
  it("always frames a part inside the picture and close to the right shape", () => {
    fc.assert(
      fc.property(fc.integer({ min: 200, max: 9000 }), fc.integer({ min: 200, max: 9000 }), fc.constantFrom(...socialSizeIds), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 1, max: 4, noNaN: true }), (width, height, id, x, y, zoom) => {
        const area = frameArea({ width, height }, id, { x, y, zoom });
        expect(area.x).toBeGreaterThanOrEqual(0);
        expect(area.y).toBeGreaterThanOrEqual(0);
        expect(area.x + area.width).toBeLessThanOrEqual(width);
        expect(area.y + area.height).toBeLessThanOrEqual(height);
        expect(Math.abs(area.width - (area.height * socialSizes[id].width) / socialSizes[id].height)).toBeLessThanOrEqual(2);
      }),
    );
  });
  it("stops at the edge, so moving back works at once", () => {
    const image = { width: 2000, height: 1000 };
    const moved = moveFrame(image, "square", middle, 5000, 0);
    expect(frameArea(image, "square", moved).x).toBe(1000);
    expect(frameArea(image, "square", moveFrame(image, "square", moved, -100, 0)).x).toBe(900);
  });
  it("uses the frame of each picture and size", () => {
    const source = { id: "s1", path: "a/b.png", type: "image/png", bytes: 1, modified: 0, image: { type: "image/png", width: 2000, height: 1000, mayBeTransparent: true } } as const;
    const { outputs } = socialTool.plan([source], { ...socialTool.defaults, sizes: ["square", "link"] }, { frames: { s1: { square: { x: 0, y: 0, zoom: 2 } } } });
    expect(outputs.map(({ name, task }) => [name, task?.kind === "image" && task.area])).toEqual([["b-square.jpg", { x: 0, y: 0, width: 500, height: 500 }], ["b-link.jpg", { x: 48, y: 0, width: 1905, height: 1000 }]]);
  });
});

it("the favicon manifest names files that are in the pack", () => {
  const { outputs } = faviconTool.plan([{ id: "s", path: "logo.png", type: "image/png", bytes: 1, modified: 0 }], { ...faviconTool.defaults, name: 'Dune "Lamps" Trading' }, {});
  const names = outputs.map(({ name }) => `/${name}`);
  const text = (name: string) => outputs.flatMap(({ task, ...output }) => (output.name === name && task?.kind === "text" ? [task.text] : []))[0]!;
  const manifest = JSON.parse(text("manifest.webmanifest"));
  expect(manifest).toMatchObject({ name: 'Dune "Lamps" Trading', short_name: "Dune" });
  for (const { src } of manifest.icons) expect(names).toContain(src);
  for (const [, address] of text("head.html").matchAll(/href="([^"]+)"/g)) expect(names).toContain(address);
});

describe("colour scale", () => {
  it("keeps the person's colour and runs from light to dark, for every kind of colour", () => {
    for (const hex of ["#6042de", "#ffffff", "#000000", "#ffff00", "#808080", "#0a0b0c", "#fefefe", "#ff0000", "#008060"]) {
      const steps = colourScale(hex);
      expect(steps.filter(({ own }) => own).map(({ colour }) => colour)).toEqual([hex]);
      const lights = steps.map(({ colour }) => toOklch(colour).l);
      lights.slice(1).forEach((light, at) => expect(light).toBeLessThanOrEqual(lights[at]! + 0.002));
    }
  });
  it("writes CSS, Tailwind and JSON", () => {
    const steps = colourScale("#6042de");
    expect(scaleText(steps, { name: "brand", format: "css" })).toMatch(/^:root \{\n {2}--brand-50: #[0-9a-f]{6};\n[^]*\n\}\n$/);
    expect(scaleText(steps, { name: "brand", format: "tailwind" })).toContain("@theme {\n  --color-brand-50:");
    expect(Object.keys((JSON.parse(scaleText(steps, { name: "brand", format: "json" })) as { brand: object }).brand)).toHaveLength(11);
  });
});
