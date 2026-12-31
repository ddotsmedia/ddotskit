import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { addFiles, chooseFiles, edge, exportPack, make, outcome, photographs, python, takeFile } from "./pack.ts";

const open = (page: Page, slug: string) => page.goto(`/tools/${slug}/`);
const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const ready = (page: Page, text: string) => expect(outcome(page)).toHaveText(text, { timeout: 20_000 });

/** Writes text files into this test's own folder. */
function files(names: Record<string, string>, date = "2025-03-09T10:00:00") {
  return Object.entries(names).map(([name, text]) => {
    const path = test.info().outputPath(name);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, text);
    utimesSync(path, new Date(date), new Date(date));
    return path;
  });
}
const archive = (kind: string) => {
  const path = test.info().outputPath(`${kind}.zip`);
  mkdirSync(join(path, ".."), { recursive: true });
  python("make_archive.py", path, kind);
  return path;
};

test("resize fits, stretches and never enlarges unless asked", async ({ page }) => {
  await open(page, "resize-images");
  await addFiles(page, [photographs[0]!, edge("solid.png")]);
  await page.getByLabel("Width").fill("1000");
  await make(page);
  await ready(page, "2 images are ready");
  expect((await exportPack(page)).images).toMatchObject([
    { name: "photo-01.jpg", format: "JPEG", width: 1000, height: 625, metadata: [] },
    { name: "solid.png", format: "PNG", width: 800, height: 500 },
  ]);
  await page.getByRole("button", { name: "Change settings" }).click();
  await page.getByLabel("Keep proportions").uncheck();
  await page.getByLabel("Height").fill("300");
  await page.getByLabel("Enlarge small pictures").check();
  await make(page);
  await ready(page, "2 images are ready");
  expect((await exportPack(page)).images.map(({ width, height }) => [width, height])).toEqual([[1000, 300], [1000, 300]]);
  await page.getByRole("button", { name: "Change settings" }).click();
  await page.getByLabel("Width").fill("0");
  await expect(page.getByRole("alert").filter({ hasText: "Enter whole numbers" })).toBeVisible();
});

test("crop keeps exactly the pixels that were typed", async ({ page }) => {
  await open(page, "crop-images");
  await addFiles(page, [edge("solid.png")]);
  for (const [label, value] of [["Width", 301], ["Height", 203], ["Left", 37], ["Top", 91]] as const) await page.getByLabel(label, { exact: true }).fill(String(value));
  await make(page);
  await ready(page, "1 image is ready");
  const { name, path } = await takeFile(page, "Save image");
  expect(name).toBe("solid.png");
  expect(Number(python("check_crop.py", edge("solid.png"), path, "37", "91", "301", "203"))).toBeLessThanOrEqual(1);
});

test("crop works with a pointer, the keyboard, a fixed shape and a turned photograph", async ({ page }) => {
  await open(page, "crop-images");
  await addFiles(page, [edge("turned.jpg")]);
  const size = page.getByTestId("crop-size");
  await expect(size).toHaveText("480 × 720");
  const corner = page.getByRole("button", { name: "Bottom right corner" });
  // Clear of the bar at the bottom, which would otherwise take the pointer.
  await corner.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const box = (await corner.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 40, box.y - 40, { steps: 4 });
  await page.mouse.up();
  await expect(size).not.toHaveText("480 × 720");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(size).toHaveText("480 × 720");
  await corner.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(size).toHaveText("479 × 720");
  await page.getByRole("radio", { name: "1:1" }).check();
  await expect(size).toHaveText("600 × 600");
  await make(page);
  await ready(page, "1 image is ready");
  await expect(page.getByRole("cell", { name: "600 × 600" })).toBeVisible();
});

test("convert warns about transparency and fills it with the chosen colour", async ({ page }) => {
  await open(page, "convert-images");
  await addFiles(page, [edge("clear.png"), photographs[0]!]);
  await page.getByRole("radio", { name: "JPEG" }).check();
  await expect(page.getByText("1 picture may have transparent areas.")).toBeVisible();
  await page.getByLabel("Colour behind transparent areas").fill("#ff0000");
  await make(page);
  await ready(page, "2 images are ready");
  const [clear, photo] = (await exportPack(page)).images;
  expect(clear).toMatchObject({ name: "clear.jpg", format: "JPEG", width: 800, height: 500 });
  const [red, green, blue] = clear!.corners[0]!;
  expect(red).toBeGreaterThan(240);
  expect(Math.max(green!, blue!)).toBeLessThan(15);
  expect(photo).toMatchObject({ name: "photo-01.jpg", format: "JPEG", metadata: [] });
});

test("compress meets the limit, and says so plainly when it cannot", async ({ page }) => {
  await open(page, "compress-images");
  await addFiles(page, photographs.slice(0, 2));
  await page.getByLabel("Largest file size in kB").fill("60");
  await make(page);
  await ready(page, "2 images are ready");
  await expect(page.getByText("Everything is complete.")).toBeVisible();
  for (const image of (await exportPack(page)).images) {
    expect(image).toMatchObject({ format: "WEBP", width: 2000 });
    expect(image.bytes).toBeLessThanOrEqual(60_000);
  }
  await page.getByRole("button", { name: "Change settings" }).click();
  await page.getByRole("radio", { name: "JPEG" }).check();
  await page.getByLabel("Largest file size in kB").fill("5");
  await make(page);
  await expect(page.getByText("2 pictures could not reach 5 kB.")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Over the limit")).toHaveCount(2);
  expect((await exportPack(page)).manifest.files.map(({ note }) => note)).toEqual(["over-limit", "over-limit"]);
  await page.getByRole("button", { name: "Change settings" }).click();
  await page.getByLabel("Allow smaller dimensions").check();
  await make(page);
  await expect(page.getByText("Everything is complete.")).toBeVisible({ timeout: 20_000 });
  for (const { bytes, width } of (await exportPack(page)).images) {
    expect(bytes).toBeLessThanOrEqual(5000);
    expect(width).toBeLessThan(2000);
  }
});

test("rename shows every new name, numbers collisions and keeps the content", async ({ page }) => {
  await open(page, "rename-files");
  const [first, second, third] = files({ "IMG_1.txt": "one", "IMG_2.txt": "two", "sub/IMG_3.csv": "three" });
  await chooseFiles(page, "Choose files", [first!, second!, third!]);
  await page.getByLabel("Pattern").fill("{date} report");
  await expect(page.getByText("1 name was already used, so a number was added.")).toBeVisible();
  await expect(page.getByRole("row", { name: /IMG_2/ })).toContainText("2025-03-09 report-2.txt");
  await page.getByLabel("Pattern").fill("{base}_{index}");
  await page.getByLabel("Find in the old name").fill("IMG_");
  await page.getByLabel("Replace with").fill("page ");
  await page.getByLabel("Digits").fill("3");
  await page.getByRole("radio", { name: "Capital letters" }).check();
  const pack = await exportPack(page);
  expect(pack.files.map(({ name, sha256, date }) => [name, sha256, date])).toEqual([
    ["PAGE 1_001.txt", hash(first!), "2025-03-09"],
    ["PAGE 2_002.txt", hash(second!), "2025-03-09"],
    ["PAGE 3_003.csv", hash(third!), "2025-03-09"],
  ]);
  await page.getByLabel("Pattern").fill("{width}");
  await expect(page.getByText(/^Use only/)).toBeVisible();
});

test("duplicates are left out only after confirmation, and come back with their kept file", async ({ page }) => {
  await open(page, "find-duplicate-files");
  const [first, second, other, late] = files({ "a.txt": "same", "b.txt": "same", "c.txt": "sane", "d.txt": "same" });
  await chooseFiles(page, "Choose files", [first!, second!, other!]);
  await expect(page.getByTestId("progress")).toHaveText("1 extra copy found");
  await page.getByRole("radio", { name: "Keep b.txt" }).check();
  await page.getByRole("button", { name: "Leave out 1 copy" }).click();
  // A copy that arrives later has not been confirmed.
  await chooseFiles(page, "Add files", [late!]);
  await expect(page.getByRole("button", { name: "Leave out 1 copy" })).toBeVisible();
  const pack = await exportPack(page);
  expect(pack.files.map(({ name }) => name)).toEqual(["b.txt", "c.txt", "d.txt"]);
  expect(pack.manifest.leftOut).toEqual([{ sourceName: "a.txt", sameAs: "b.txt" }]);
  await page.getByRole("button", { name: "Put the copies back" }).click();
  expect((await exportPack(page)).files).toHaveLength(4);
});

test("create ZIP keeps folders, dates and bytes", async ({ page }) => {
  await open(page, "create-zip");
  const paths = files({ "trip/notes.txt": "word ".repeat(2000), "trip/deep/manifest.json": "{}", "trip/.hidden": "no" });
  await chooseFiles(page, "Choose a folder", [test.info().outputPath("trip")]);
  await expect(page.getByTestId("progress")).toHaveText(/^2 files/);
  const pack = await exportPack(page, "Create ZIP");
  expect(pack.files.map(({ name, sha256, date }) => [name, sha256, date]).sort()).toEqual([
    ["trip/deep/manifest.json", hash(paths[1]!), "2025-03-09"],
    ["trip/notes.txt", hash(paths[0]!), "2025-03-09"],
  ]);
  const notes = pack.files.find(({ name }) => name.endsWith("notes.txt"))!;
  expect(notes.packed).toBeLessThan(notes.bytes / 10);
  await page.getByLabel("Add a list of files").uncheck();
  await page.getByLabel("Make files smaller").uncheck();
  const plain = await exportPack(page, "Create ZIP");
  expect(plain.manifest).toBeNull();
  expect(plain.files.every(({ bytes, packed }) => bytes === packed)).toBe(true);
});

test("extract refuses dangerous entries and takes only what is selected", async ({ page }) => {
  await page.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker);
  await open(page, "extract-zip");
  await chooseFiles(page, "Choose ZIP files", [archive("mixed")]);
  await expect(page.getByTestId("progress")).toHaveText(/^3 of 3 selected/);
  await expect(page.getByText("This file’s path points outside its folder, so it was refused.")).toHaveCount(2);
  await expect(page.getByText("This is a link to another place, not a file, so it was refused.")).toBeVisible();
  await page.getByRole("button", { name: "Select none" }).click();
  await page.getByLabel("docs/two.txt").check();
  await page.getByRole("button", { name: "Extract 1 file" }).click();
  await ready(page, "1 file is ready");
  const { name, path } = await takeFile(page, "Save file");
  expect([name, readFileSync(path, "utf8")]).toEqual(["two.txt", "second"]);
});

test("extract saves to a folder without overwriting anything", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium lets a page write to a folder");
  // The browser's private folder stands in for the window, which a test cannot use.
  await page.addInitScript(() => Object.assign(window, { showDirectoryPicker: () => navigator.storage.getDirectory() }));
  await open(page, "extract-zip");
  await chooseFiles(page, "Choose ZIP files", [archive("mixed")]);
  await page.getByRole("button", { name: "Extract 3 files" }).click();
  await ready(page, "3 files are ready");
  const save = page.getByRole("button", { name: "Save to a folder" }).first();
  for (let times = 0; times < 2; times++) {
    await save.click();
    await expect(page.getByText(/^3 files were saved/)).toBeVisible();
    await expect(save).toBeEnabled();
  }
  const saved = await page.evaluate(async () => {
    const list = async (folder: FileSystemDirectoryHandle, prefix = ""): Promise<string[]> => {
      const found: string[] = [];
      for await (const [name, handle] of (folder as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
        if (handle.kind === "directory") found.push(...(await list(handle as FileSystemDirectoryHandle, `${prefix}${name}/`)));
        else found.push(`${prefix}${name}: ${await (await (handle as FileSystemFileHandle).getFile()).text()}`);
      }
      return found.sort();
    };
    return list(await navigator.storage.getDirectory());
  });
  expect(saved).toEqual(["docs/one-2.txt: first", "docs/one.txt: first", "docs/two-2.txt: second", "docs/two.txt: second", "three-2.txt: UNIQUE-CONTENT", "three.txt: UNIQUE-CONTENT"]);
});

test("extract reports a damaged entry, a damaged ZIP and a crowded one", async ({ page }) => {
  await open(page, "extract-zip");
  const [notZip] = files({ "broken.zip": "this is not an archive" });
  await chooseFiles(page, "Choose ZIP files", [archive("damaged"), notZip!, archive("crowded")]);
  await expect(page.getByText("This ZIP is damaged and its list of files cannot be read.")).toBeVisible();
  await expect(page.getByText("This ZIP holds more than 2,000 files, which is the limit.")).toBeVisible();
  await page.getByRole("button", { name: "Extract 3 files" }).click();
  await ready(page, "2 files are ready");
  await expect(page.getByText("This file is damaged inside the ZIP, so it was thrown away.")).toBeVisible();
});

test("search finds tools from any page, and Escape closes it", async ({ page }) => {
  await page.goto("/privacy/");
  await expect(page.getByRole("button", { name: "Search tools" })).toBeEnabled();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await search.fill("unzip");
  await expect(page.getByRole("dialog").getByRole("link")).toHaveText(["Extract a ZIP"]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Search tools" }).click();
  await search.fill("nothing like this");
  await expect(page.getByText("No tool matches “nothing like this”.")).toBeVisible();
  await search.fill("jpg to png");
  await page.getByRole("dialog").getByRole("link").first().click();
  await expect(page).toHaveURL(/tools\/convert-images/);
});

test("home offers only tools that fit, and results continue in another tool", async ({ page }) => {
  await page.goto("/");
  const [note] = files({ "note.txt": "hello" });
  await chooseFiles(page, "Choose files", [photographs[0]!, note!]);
  await expect(outcome(page)).toHaveText("2 files");
  await expect(outcome(page)).toBeFocused();
  await expect(page.locator(".chosen .tool-list").getByRole("button")).toHaveText(["Rename files", "Find duplicate files", "Create a ZIP", "File checksums", "Split a file"]);
  await chooseFiles(page, "Choose other files", [photographs[0]!]);
  await page.locator(".chosen").getByRole("button", { name: "Resize images" }).click();
  await page.getByLabel("Width").fill("700");
  await make(page);
  await ready(page, "1 image is ready");
  await page.getByRole("button", { name: "Convert images" }).click();
  await expect(page).toHaveURL(/tools\/convert-images/);
  await page.getByRole("radio", { name: "PNG" }).check();
  await make(page);
  await expect(page.getByRole("cell", { name: "700 × 438" })).toBeVisible();
  await page.getByRole("button", { name: "Create a ZIP" }).click();
  await expect(page).toHaveURL(/tools\/create-zip/);
  expect((await exportPack(page, "Create ZIP")).images).toMatchObject([{ name: "photo-01.png", format: "PNG", width: 700, height: 438 }]);
});

test("a recipe opens the tool it belongs to", async ({ page }) => {
  await open(page, "compress-images");
  await page.getByLabel("Largest file size in kB").fill("90");
  await page.getByLabel("Recipe name").fill("For email");
  await page.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/recipes/");
  await expect(page.getByText("Compress images: Under 90 kB, WebP")).toBeVisible();
  await page.getByRole("link", { name: "Open", exact: true }).click();
  await expect(page).toHaveURL(/tools\/compress-images/);
  await expect(page.getByText("Recipe “For email” is ready to use.")).toBeVisible();
  await expect(page.getByLabel("Largest file size in kB")).toHaveValue("90");
});
