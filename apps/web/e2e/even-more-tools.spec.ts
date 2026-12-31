import { createHash, createHmac, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { addFiles, chooseFiles, edge, make, outcome, python, takeFile } from "./pack.ts";

const open = (page: Page, slug: string) => page.goto(`/tools/${slug}/`);
const add = (page: Page, files: string[]) => chooseFiles(page, /^(Choose|Add) files$/, files);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const makeFiles = (page: Page) => button(page, /^Make \d+ files?$/).click();
const ready = (page: Page, text: string) => expect(outcome(page)).toHaveText(text, { timeout: 20_000 });
function file(name: string, content: string | Uint8Array) {
  const path = test.info().outputPath(name);
  writeFileSync(path, content);
  return path;
}

/**
 * Firefox saves a WebP picture and opens it in a tab as well. Playwright then reports no download,
 * although the file is there (checked with Firefox 162), so the test takes the picture out in a ZIP.
 */
async function saveInZip(page: Page) {
  await button(page, "Create a ZIP").click();
  const { path } = await takeFile(page, "Create ZIP");
  const files = JSON.parse(python("check_more.py", "unzip", path, test.info().outputPath("zip"))) as string[];
  return files.find((file) => file.endsWith(".webp"))!;
}

for (const name of ["notes.jpg", "notes.png", "notes.webp"]) {
  test(`hidden details are shown and taken out of ${name}, and the picture stays the same`, async ({ page }) => {
    await open(page, "photo-details");
    await addFiles(page, [edge(name), edge("solid.png")]);
    await expect(page.getByText("-25.20000, 55.27000")).toBeVisible();
    await expect(page.getByText("Dots Camera 7")).toBeVisible();
    await expect(page.getByText("1 photo tells where it was taken.")).toBeVisible();
    await expect(page.getByText("This picture holds no hidden details.")).toBeVisible();
    await makeFiles(page);
    await ready(page, "1 file is ready");
    const path = name.endsWith(".webp") ? await saveInZip(page) : (await takeFile(page, "Save file")).path;
    // 274 is the turn, without which the picture would lie on its side.
    expect(JSON.parse(python("check_more.py", "notes", path, edge(name)))).toEqual({ tags: [274], place: 0, camera: 0, info: [], difference: 0 });
  });
}

test("a picture becomes black and white, and nothing is made at zero", async ({ page }) => {
  await open(page, "adjust-images");
  await addFiles(page, [edge("solid.png")]);
  await button(page, "Back to zero").click();
  await expect(button(page, /^Make 1 image$/)).toHaveCount(0);
  await button(page, "Black and white").click();
  await make(page);
  await ready(page, "1 image is ready");
  const { path } = await takeFile(page, "Save image");
  expect(JSON.parse(python("check_more.py", "greys", path))).toEqual({ size: [800, 500], spread: 0 });
});

test("a file is split, and the parts join to the same bytes in any order", async ({ page }) => {
  const content = randomBytes(25_500);
  await open(page, "split-file");
  await add(page, [file("film.bin", content), file("small.txt", "small")]);
  await page.getByRole("radio", { name: "KB" }).check();
  await page.getByLabel("Largest size of a part").fill("10");
  await expect(page.getByText("3 parts", { exact: true })).toBeVisible();
  await expect(page.getByText("Already fits, so it stays whole")).toBeVisible();
  await makeFiles(page);
  await ready(page, "3 files are ready");
  const { path } = await takeFile(page, "Export ZIP");
  const parts = JSON.parse(python("check_more.py", "unzip", path, test.info().outputPath("parts"))) as string[];
  const inParts = parts.filter((name) => /\.\d{3}$/.test(name)).sort();
  expect(Buffer.concat(inParts.map((name) => readFileSync(name)))).toEqual(content);
  await open(page, "join-files");
  await add(page, [inParts[2]!, inParts[0]!]);
  await expect(page.getByText(/^Missing: .?002/)).toBeVisible();
  await add(page, [inParts[1]!]);
  await add(page, [file("notes.txt", "no part")]);
  await expect(page.getByTestId("progress")).toHaveText("3 files");
  await expect(page.getByText("This name does not end in a number such as .001, so its place is unknown.")).toBeVisible();
  await expect(page.getByText("Missing:", { exact: false })).toHaveCount(0);
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const joined = await takeFile(page, "Save file");
  expect(joined.name).toBe("film.bin");
  expect(readFileSync(joined.path)).toEqual(content);
});

test("text hashes and signatures agree with Node, and no recipe keeps the key", async ({ page }) => {
  const text = "Dubai دبي\nline two ";
  await open(page, "hash-text");
  await page.getByLabel("Text", { exact: true }).fill(text);
  await expect(page.getByText(createHash("sha512").update(text).digest("hex"))).toBeVisible();
  await page.getByLabel("Secret key").fill("very secret");
  await expect(page.getByText(createHmac("sha256", "very secret").update(text).digest("hex"))).toBeVisible();
  await page.getByRole("radio", { name: "Base64" }).check();
  await expect(page.getByText(createHmac("sha384", "very secret").update(text).digest("base64"))).toBeVisible();
  await button(page, "Save recipe").click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/recipes/");
  await expect(page.getByRole("main").getByText("Base64", { exact: true })).toBeVisible();
  await expect(page.getByText("very secret")).toHaveCount(0);
});

test("a gradient gets another colour, loses it again and saves the code on screen", async ({ page }) => {
  await open(page, "css-gradient");
  await button(page, "Add a colour").click();
  await page.getByLabel("Colour 3", { exact: true }).last().fill("#00ff00");
  const code = page.getByRole("region", { name: "Code" });
  await expect(code).toContainText("linear-gradient(120deg, #6042de 0%, #00ff00 50%, #f7a072 100%)");
  await button(page, "Remove colour 1").click();
  await page.getByLabel("Even mixing").uncheck();
  await page.getByRole("radio", { name: "Circle" }).check();
  await expect(code).toHaveText("background: radial-gradient(circle, #00ff00 50%, #f7a072 100%);");
  expect(await page.locator(".gradient").evaluate((own) => getComputedStyle(own).backgroundImage)).toContain("radial-gradient(circle, rgb(0, 255, 0) 50%");
  const { path } = await takeFile(page, "Save");
  expect(readFileSync(path, "utf8")).toBe(".gradient {\n  background: radial-gradient(circle, #00ff00 50%, #f7a072 100%);\n}\n");
});
