import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";

const fixtures = fileURLToPath(new URL("../../../packages/fixtures/images", import.meta.url));
const pack = join(fixtures, "pack");

/** The 20 photographs of Demonstration A. Two of them share a file name. */
export const photographs = [...readdirSync(pack).filter((name) => name.endsWith(".jpg")).sort().map((name) => join(pack, name)), join(pack, "again/photo-01.jpg")];
export const edge = (name: string) => join(fixtures, "edge", name);

export interface CheckedPack {
  images: { name: string; bytes: number; format: string; signature: string; width: number; height: number; metadata: string[]; corners: number[][]; alpha: number }[];
  files: { name: string; sha256: string; date: string; bytes: number; packed: number }[];
  manifest: {
    recipe: { name: string; steps: { settings: Record<string, unknown> }[] };
    totals: { files: number; bytes: number };
    files: { name: string; source: string; width: number; height: number; bytes: number; note?: string }[];
    failed: { sourceName: string; reason: string }[];
    leftOut?: { sourceName: string; sameAs: string }[];
  };
}

export async function chooseFiles(page: Page, button: string | RegExp, files: string[]) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: button }).first().click()]);
  await chooser.setFiles(files);
}
export const addFiles = (page: Page, files: string[]) => chooseFiles(page, /^(Choose|Add) photographs$/, files);

export const make = (page: Page) => page.getByRole("button", { name: /^Make \d+ images?$/ }).click();
export const outcome = (page: Page) => page.getByRole("heading", { level: 1 });

export const python = (script: string, ...args: string[]) => execFileSync("python3", ["-I", fileURLToPath(new URL(script, import.meta.url)), ...args], { encoding: "utf8" });

export async function takeFile(page: Page, button: string): Promise<{ name: string; path: string }> {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).first().click()]);
  return { name: download.suggestedFilename(), path: await download.path() };
}

export async function exportPack(page: Page, button = "Export ZIP"): Promise<CheckedPack> {
  return JSON.parse(python("check_pack.py", (await takeFile(page, button)).path)) as CheckedPack;
}

export function expectDemonstrationA({ images, manifest }: CheckedPack) {
  const count = (width: number) => images.filter((image) => image.width === width).length;
  expect(images).toHaveLength(46);
  expect([count(480), count(960), count(1600)]).toEqual([20, 16, 10]);
  for (const { signature, format, width, height, metadata } of images) {
    expect({ signature, format, height, metadata }).toEqual({ signature: "RIFFWEBP", format: "WEBP", height: (width * 5) / 8, metadata: [] });
  }
  expect(new Set(images.map(({ name }) => name.toLowerCase())).size).toBe(46);
  expect(images.map(({ name }) => name)).toEqual(expect.arrayContaining(["photo-01-480.webp", "photo-01-2-480.webp"]));
  expect(manifest.files.map(({ name, width, height, bytes }) => ({ name, width, height, bytes }))).toEqual(images.map(({ name, width, height, bytes }) => ({ name, width, height, bytes })));
  expect(manifest.totals).toEqual({ files: 46, bytes: images.reduce((sum, { bytes }) => sum + bytes, 0) });
}
