import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { chooseFiles, outcome, python, takeFile } from "./pack.ts";

type Pictures = Record<string, { format: string; sizes: number[][]; corner: number[]; middle: number[]; edge: number[] }>;
const open = (page: Page, slug: string) => page.goto(`/tools/${slug}/`);
const read = async (page: Page) => JSON.parse(python("check_design.py", (await takeFile(page, "Export ZIP")).path)) as Pictures & Record<string, string>;
function draw(name: string, kind: string) {
  const path = test.info().outputPath(name);
  mkdirSync(dirname(path), { recursive: true });
  python("draw.py", kind, path);
  return path;
}
/** The formula of WCAG 2.2, written here a second time. */
function ratio(first: string, second: string) {
  const [light, dark] = [first, second]
    .map((hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4)))
    .map(([red, green, blue]) => 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!)
    .sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

test("image palette finds the colours of a drawing in order of their area", async ({ page }) => {
  await open(page, "image-palette");
  await chooseFiles(page, "Choose photographs", [draw("flags.png", "stripes")]);
  await expect(page.locator(".hex")).toHaveText(["#1f6feb", "#d62839", "#ffd166"]);
  await expect(page.locator(".share")).toHaveText(["60%", "30%", "10%"]);
  await page.getByRole("radio", { name: "JSON" }).check();
  await page.getByRole("button", { name: "Make 1 file" }).click();
  await expect(outcome(page)).toHaveText("1 file is ready");
  const { name } = await takeFile(page, "Save file");
  expect(name).toMatch(/\.json$/);
});

test("contrast checker agrees with the WCAG formula, and its suggestions pass", async ({ page }) => {
  await open(page, "contrast-checker");
  const [text, background] = [page.getByRole("textbox", { name: "Text colour", exact: true }), page.getByRole("textbox", { name: "Background colour", exact: true })];
  await expect(text).toBeEditable();
  await text.fill("rgb(119 119 119)");
  await background.fill("#fff");
  // 4.478 to one, which must not be rounded up to a pass.
  await expect(page.getByTestId("ratio")).toHaveText("4.47:1");
  await expect(page.locator(".contrast-rules [data-passes=true]")).toHaveCount(2);
  await page.getByRole("button", { name: /^.*Make the text .*level AA$/ }).click();
  await expect(page.locator(".contrast-rules [data-passes=true]")).toHaveCount(4);
  expect(ratio(await text.inputValue(), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("ratio")).toHaveText("4.47:1");
  await text.fill("not a colour");
  await expect(page.getByText("This is not a colour. Try #6042de.")).toBeVisible();
});

test("favicon generator makes a complete set", async ({ page }) => {
  await open(page, "favicon-generator");
  await chooseFiles(page, "Choose a picture", [draw("logo.png", "logo")]);
  await page.getByLabel("Site name").fill("Three Dots");
  await page.getByLabel("Site name").blur();
  await page.getByRole("button", { name: "Make 7 files" }).click();
  await expect(outcome(page)).toHaveText("7 files are ready", { timeout: 20_000 });
  const icons = await read(page);
  expect(icons["favicon.ico"]).toMatchObject({ format: "ICO", sizes: [[16, 16], [32, 32], [48, 48]] });
  expect(icons["icon-192.png"]).toMatchObject({ format: "PNG", sizes: [[192, 192]], corner: [0, 0, 0, 0], middle: [214, 40, 57, 255] });
  expect(icons["icon-512.png"]).toMatchObject({ sizes: [[512, 512]] });
  // The phone icons have no transparency, and the Android one keeps the drawing away from the edge.
  expect(icons["apple-touch-icon.png"]).toMatchObject({ sizes: [[180, 180]], corner: [255, 255, 255, 255] });
  expect(icons["icon-maskable-512.png"]).toMatchObject({ sizes: [[512, 512]], corner: [255, 255, 255, 255], edge: [255, 255, 255, 255], middle: [214, 40, 57, 255] });
  const manifest = JSON.parse(icons["manifest.webmanifest"]! as string) as { name: string; icons: { src: string }[] };
  expect(manifest.name).toBe("Three Dots");
  for (const { src } of manifest.icons) expect(Object.keys(icons)).toContain(src.replace(/^\//, ""));
  for (const [, address] of (icons["head.html"]! as string).matchAll(/href="\/([^"]+)"/g)) expect(Object.keys(icons)).toContain(address);
});

test("social media images follow the frame, by keyboard, pointer and zoom", async ({ page }) => {
  await open(page, "social-media-images");
  await chooseFiles(page, "Choose photographs", [draw("halves.png", "halves")]);
  for (const name of ["Portrait post", "Story or reel", "Link preview"]) await page.getByRole("checkbox", { name }).uncheck();
  await page.getByRole("radio", { name: "PNG" }).check();
  const frame = page.getByRole("button", { name: "Move the picture in Square post" });
  const make = async () => {
    await page.getByRole("button", { name: "Make 1 image" }).click();
    await expect(outcome(page)).toHaveText("1 image is ready", { timeout: 20_000 });
    const { path } = await takeFile(page, "Save image");
    const picture = JSON.parse(python("draw.py", "read", path)) as { size: number[]; left: number[]; right: number[] };
    await page.getByRole("button", { name: "Change settings" }).click();
    return picture;
  };
  const [red, blue] = [[214, 40, 57], [31, 111, 235]];
  // The middle of the picture holds both halves.
  expect(await make()).toEqual({ size: [1080, 1080], left: red, right: blue });
  await frame.focus();
  for (let press = 0; press < 30; press++) await page.keyboard.press("ArrowLeft");
  expect(await make()).toMatchObject({ left: red, right: red });
  await page.getByRole("button", { name: "Centre the picture in Square post" }).click();
  await frame.scrollIntoViewIfNeeded();
  const box = (await frame.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.1, box.y + 40, { steps: 4 });
  await page.mouse.up();
  expect(await make()).toMatchObject({ left: blue, right: blue });
  // One drag is one step back.
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("slider", { name: "Zoom of Square post" }).press("End");
  expect(await make()).toMatchObject({ size: [1080, 1080], left: red, right: blue });
  await expect(page.getByText("Will look soft, because this part of the picture is small.")).toBeVisible();
});
