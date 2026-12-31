import { decodeRecipe, encodeRecipe } from "@ddotskit/engine";
import { describe, expect, it } from "vitest";
import { toolIds, tools } from "./catalog.ts";
import { agrees, checksumLines, checksumOf, checksumTool, newNames, readExpected, renameTool, sameContent, duplicatesTool, createZipTool, extractZipTool } from "./files/index.ts";
import { compressTool, convertTool, cropArea, cropTool, dragArea, largestArea, resizedTo, resizeTool, toShares, turnTool, watermarkTool } from "./image/index.ts";
import { hashText } from "./data/index.ts";
import { gradientCss, gradientTool } from "./design/index.ts";
import { groupParts, joinFilesTool, splitFileTool } from "./files/index.ts";
import { adjustTool, photoDetailsTool } from "./image/index.ts";
import type { ReadySource } from "./runtime/workflow.ts";

const file = (path: string, more: Partial<ReadySource> = {}): ReadySource => ({ id: path, path, type: "text/plain", bytes: 10, modified: new Date(2026, 0, 5).getTime(), ...more });
const picture = (path: string, width: number, height: number, type: "image/jpeg" | "image/png" | "image/webp" = "image/jpeg") => file(path, { type, image: { type, width, height, mayBeTransparent: type !== "image/jpeg" } });

describe("every tool", () => {
  it("is listed under its launch ID", () => {
    expect(tools.all.map(({ id }) => id)).toEqual(toolIds);
  });
  it.each(tools.all)("$slug returns the same settings from a shared recipe and refuses others", (tool) => {
    const recipe = tool.toRecipe("id", "Name", tool.defaults);
    const shared = decodeRecipe(encodeRecipe(recipe));
    expect(shared.ok && tool.fromRecipe(shared.recipe)).toEqual(tool.defaults);
    expect(tool.fromRecipe({ ...recipe, steps: [...recipe.steps, ...recipe.steps] })).toBeUndefined();
    expect(tool.fromRecipe({ ...recipe, steps: [{ ...recipe.steps[0]!, settings: { surprise: true } }] })).toBeUndefined();
  });
  it.each(tools.all)("$slug plans nothing for no files", (tool) => {
    expect(tool.plan([], tool.defaults, {}).outputs).toEqual([]);
  });
});

describe("resize", () => {
  const settings = resizeTool.defaults;
  it("fits inside the size, keeps the proportions and never enlarges by default", () => {
    expect(resizedTo({ width: 2400, height: 1600 }, settings)).toEqual({ width: 1200, height: 800 });
    expect(resizedTo({ width: 600, height: 400 }, settings)).toEqual({ width: 600, height: 400 });
    expect(resizedTo({ width: 600, height: 400 }, { ...settings, enlarge: true })).toEqual({ width: 1200, height: 800 });
    expect(resizedTo({ width: 2400, height: 1600 }, { ...settings, height: 400 })).toEqual({ width: 600, height: 400 });
    expect(resizedTo({ width: 3000, height: 1 }, settings)).toEqual({ width: 1200, height: 1 });
  });
  it("stretches only when the lock is off", () => {
    expect(resizedTo({ width: 2400, height: 1600 }, { ...settings, keepRatio: false, height: 500 })).toEqual({ width: 1200, height: 500 });
    expect(resizeTool.settingsSchema.safeParse({ ...settings, keepRatio: false }).success).toBe(false);
    expect(resizeTool.settingsSchema.safeParse({ ...settings, width: null }).success).toBe(false);
  });
  it("keeps the format, folder and name", () => {
    expect(resizeTool.plan([picture("shop/a.JPG", 10, 10), picture("b.png", 10, 10, "image/png")], settings, {}).outputs.map(({ name, type }) => [name, type])).toEqual([
      ["shop/a.JPG", "image/jpeg"],
      ["b.png", "image/png"],
    ]);
  });
});

describe("crop", () => {
  const free = cropTool.defaults;
  it("returns the exact pixels that were typed", () => {
    for (const [width, height] of [[1999, 1333], [7, 5], [8191, 3]] as const) {
      const image = { width, height };
      for (const area of [{ x: 1, y: 0, width: width - 2, height }, { x: width - 1, y: height - 1, width: 1, height: 1 }]) expect(cropArea(image, { ...free, ...toShares(image, area) })).toEqual(area);
    }
  });
  it("keeps a fixed ratio on pictures of another shape", () => {
    const shares = largestArea({ width: 2000, height: 1000 }, "1:1");
    expect(cropArea({ width: 2000, height: 1000 }, { ...free, ...shares, ratio: "1:1" })).toEqual({ x: 500, y: 0, width: 1000, height: 1000 });
    const other = cropArea({ width: 900, height: 1600 }, { ...free, ...shares, ratio: "1:1" });
    expect(other.width).toBe(other.height);
    expect(other.x * 2 + other.width).toBe(900);
  });
  it("keeps a dragged area inside the picture and in its shape", () => {
    const image = { width: 1000, height: 600 };
    const area = { x: 100, y: 100, width: 300, height: 300 };
    expect(dragArea(image, area, "move", 900, -900, "free")).toEqual({ ...area, x: 700, y: 0 });
    expect(dragArea(image, area, "nw", -500, 50, "free")).toEqual({ x: 0, y: 150, width: 400, height: 250 });
    expect(dragArea(image, area, "se", 900, 10, "1:1")).toEqual({ x: 100, y: 100, width: 500, height: 500 });
    expect(dragArea(image, area, "nw", 900, 900, "free")).toMatchObject({ width: 1, height: 1 });
  });
  it("refuses an area outside the picture", () => {
    expect(cropTool.settingsSchema.safeParse({ ...free, x: 0.5 }).success).toBe(false);
  });
});

it("convert changes extensions and keeps the names apart", () => {
  const { outputs } = convertTool.plan([picture("a.jpg", 9, 9), picture("a.png", 9, 9, "image/png"), picture("wrong.png", 9, 9)], convertTool.defaults, {});
  expect(outputs.map(({ name }) => name)).toEqual(["a.webp", "a-2.webp", "wrong.webp"]);
});

it("compress passes the limit in bytes", () => {
  expect(compressTool.plan([picture("a.png", 9, 9, "image/png")], compressTool.defaults, {}).outputs[0]).toMatchObject({ name: "a.webp", task: { limit: { maxBytes: 200_000, mayShrink: false } } });
});

describe("rename", () => {
  const settings = renameTool.defaults;
  it("applies every token and keeps folders and extensions", () => {
    expect(newNames([file("trip/IMG_1.JPG"), file("b.tar.gz")], { ...settings, pattern: "{date}_{base}_{index}", find: "IMG_", replace: "photo ", digits: 3 }).map(({ to }) => to)).toEqual([
      "trip/2026-01-05_photo 1_001.JPG",
      expect.stringMatching(/^2026-01-05_b.*_002.*\.gz$/),
    ]);
  });
  it("marks names that had to be numbered", () => {
    const names = newNames([file("a.txt"), file("b.txt"), file("x/b.txt")], { ...settings, pattern: "same", letters: "upper" });
    expect(names.map(({ to, numbered }) => [to, numbered])).toEqual([["SAME.txt", false], ["SAME-2.txt", true], ["x/SAME.txt", false]]);
  });
  it("refuses unknown tokens", () => {
    expect(renameTool.settingsSchema.safeParse({ ...settings, pattern: "{width}" }).success).toBe(false);
  });
});

it("duplicates compares content, not names, and never leaves files out by itself", () => {
  const sources = [{ ...file("a"), fingerprint: "1" }, { ...file("b"), fingerprint: "2" }, { ...file("c"), fingerprint: "1" }];
  expect(sameContent(sources).map((group) => group.map(({ id }) => id))).toEqual([["a", "c"], ["b"]]);
  expect(duplicatesTool.plan(sources, {}, {}).outputs).toHaveLength(3);
});

it("create ZIP keeps folders and separates equal names", () => {
  expect(createZipTool.plan([file("x/a.txt"), { ...file("x/a.txt"), id: "2" }, file("a.txt")], createZipTool.defaults, {}).outputs.map(({ name }) => name)).toEqual(["x/a.txt", "x/a-2.txt", "a.txt"]);
});

it("extract ZIP refuses unsafe entries and says why", () => {
  const entry = (name: string, problem?: string) => ({ name, bytes: name.endsWith("/") ? 0 : 5, problem }) as never;
  const archive = file("z.zip", { entries: [entry("docs/"), entry("docs/a.txt"), entry("b/a.txt"), entry("../../evil.sh"), entry("/etc/passwd"), entry("secret.txt", "encrypted"), entry("link", "link")] });
  const kept = extractZipTool.plan([archive], { keepFolders: true }, {});
  expect(kept.outputs.map(({ name }) => name)).toEqual(["docs/a.txt", "b/a.txt"]);
  expect(kept.problems?.map(({ entry, reason }) => [entry, reason])).toEqual([["../../evil.sh", "unsafe-path"], ["/etc/passwd", "unsafe-path"], ["secret.txt", "encrypted"], ["link", "link"]]);
  expect(extractZipTool.plan([archive], { keepFolders: false }, {}).outputs.map(({ name }) => name)).toEqual(["a.txt", "a-2.txt"]);
});

describe("rotate and flip", () => {
  const sources = [picture("a.jpg", 400, 300), picture("b.png", 10, 20, "image/png")];
  it("adds the turn of one picture to the turn of all", () => {
    const { outputs } = turnTool.plan(sources, turnTool.defaults, { turns: { "b.png": 90 } });
    expect(outputs.map(({ name, width, height, task }) => [name, width, height, task?.kind === "image" && task.turned?.turn])).toEqual([["a.jpg", 300, 400, 90], ["b.png", 10, 20, 180]]);
  });
  it("leaves out pictures that stay as they are", () => {
    const none = { ...turnTool.defaults, turn: 0 as const };
    expect(turnTool.plan(sources, none, {}).outputs).toEqual([]);
    expect(turnTool.plan(sources, none, { turns: { "a.jpg": 270 } }).outputs.map(({ name }) => name)).toEqual(["a.jpg"]);
    expect(turnTool.plan(sources, { ...none, flipX: true }, {}).outputs).toHaveLength(2);
  });
});

it("watermark needs some text", () => {
  expect(watermarkTool.settingsSchema.safeParse({ ...watermarkTool.defaults, text: "  " }).success).toBe(false);
  expect(watermarkTool.plan([picture("a.jpg", 4, 3)], watermarkTool.defaults, {}).outputs[0]).toMatchObject({ name: "a.jpg", width: 4, height: 3, task: { mark: { text: "© 2026", place: "se" } } });
});

describe("checksums", () => {
  const [a, b] = ["a".repeat(64), "b".repeat(64)];
  it("reads a checksum alone, with a label and in both usual lists", () => {
    expect(readExpected(`${a.toUpperCase()}\nSHA-256: ${b}\n${a}  file one.zip\n${b} *two.zip\nSHA256 (three.zip) = ${a}\nnothing here\nabc123`)).toEqual([{ hash: a }, { hash: b }, { hash: a, name: "file one.zip" }, { hash: b, name: "two.zip" }, { hash: a, name: "three.zip" }]);
    expect([40, 64, 96, 128].map((length) => checksumOf({ hash: "0".repeat(length) }))).toEqual(["SHA-1", "SHA-256", "SHA-384", "SHA-512"]);
    expect(readExpected("0".repeat(50))).toEqual([]);
  });
  it("goes by the file name when the list has one", () => {
    const file = { path: "folder/two.zip", fingerprint: a };
    expect(agrees([{ hash: a, name: "one.zip" }, { hash: b, name: "two.zip" }], file)).toBe(false);
    expect(agrees([{ hash: a, name: "two.zip" }], file)).toBe(true);
    expect(agrees([{ hash: a }], file)).toBe(true);
    expect(agrees([{ hash: b }], file)).toBe(false);
    expect(agrees([{ hash: b, name: "other.zip" }], file)).toBeUndefined();
  });
  it("writes the list that other programs check", () => {
    expect(checksumLines([{ path: "x/a.txt", fingerprint: a }, { path: "b.txt", fingerprint: b }])).toBe(`${a}  x/a.txt\n${b}  b.txt\n`);
    expect(checksumTool.plan([file("a.txt", { fingerprint: a })], checksumTool.defaults, {}).outputs[0]).toMatchObject({ name: "SHA256SUMS.txt" });
  });
});

describe("split and join", () => {
  it("cuts a file into parts that cover it exactly", () => {
    const { outputs, problems } = splitFileTool.plan([file("a/film.mp4", { bytes: 2500 }), file("small", { bytes: 1000 }), file("huge", { bytes: 1_000_000 })], { size: 1, unit: "KB" }, {});
    expect(outputs.map(({ name, task }) => [name, task])).toEqual([
      ["a/film.mp4.001", { kind: "part", from: 0, to: 1000 }],
      ["a/film.mp4.002", { kind: "part", from: 1000, to: 2000 }],
      ["a/film.mp4.003", { kind: "part", from: 2000, to: 2500 }],
    ]);
    expect(problems).toEqual([{ sourceId: "huge", reason: "too-many-parts" }]);
  });
  it("joins parts by number and refuses gaps, repeats and other files", () => {
    const parts = ["b.zip.002", "a.pdf.002", "b.zip.001", "c.txt.001", "c.txt.003", "notes.txt", "x.000"].map((name) => file(name));
    const { outputs, problems } = joinFilesTool.plan(parts, {}, {});
    expect(outputs.map(({ name, inputs, bytes, type }) => [name, inputs, bytes, type])).toEqual([["b.zip", ["b.zip.001", "b.zip.002"], 20, "application/zip"]]);
    expect(problems).toEqual([
      { sourceId: "notes.txt", reason: "not-a-part" }, { sourceId: "x.000", reason: "not-a-part" },
      { sourceId: "a.pdf.002", reason: "missing-part" }, { sourceId: "c.txt.001", reason: "missing-part" },
    ]);
    expect(groupParts([file("a.001"), file("a.001", { id: "again" })]).groups[0]!.repeated).toEqual([1]);
  });
});

describe("photo details and colours", () => {
  it("makes copies only of pictures that tell something", () => {
    const [told, plain] = [picture("a.jpg", 10, 5), picture("b.jpg", 10, 5)];
    const { outputs } = photoDetailsTool.plan([{ ...told, notes: { blocks: [{ name: "exif", bytes: 9 }] } }, { ...plain, notes: { blocks: [] } }], {}, {});
    expect(outputs.map(({ name }) => name)).toEqual(["a.jpg"]);
  });
  it("makes nothing while every slider is at zero", () => {
    const plain = { ...adjustTool.defaults, brightness: 0, contrast: 0, saturation: 0 };
    expect(adjustTool.plan([picture("a.jpg", 10, 5)], plain, {}).outputs).toEqual([]);
    expect(adjustTool.plan([picture("a.jpg", 10, 5)], { ...plain, warmth: 1 }, {}).outputs).toHaveLength(1);
  });
});

it("hashes and signs text like the published examples", async () => {
  expect(await hashText("abc", "SHA-256", "hex")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  expect(await hashText("what do ya want for nothing?", "SHA-256", "hex", "Jefe")).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
  expect(await hashText("", "SHA-1", "base64")).toBe("2jmj7l5rSw0yVb/vlWAYkK/YBwk=");
});

it("writes gradients with their colours in order, and refuses lists that do not match", () => {
  const settings = { ...gradientTool.defaults, colours: ["#ffffff", "#000000"], places: [80, 10] };
  expect(gradientCss(settings)).toEqual(["linear-gradient(120deg, #000000 10%, #ffffff 80%)", "linear-gradient(120deg in oklab, #000000 10%, #ffffff 80%)"]);
  expect(gradientCss({ ...settings, kind: "radial", even: false })).toEqual(["radial-gradient(circle, #000000 10%, #ffffff 80%)"]);
  expect(gradientTool.settingsSchema.safeParse({ ...settings, places: [1] }).success).toBe(false);
});
