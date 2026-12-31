import { expect, test } from "@playwright/test";
import { addFiles, edge, exportPack, make, outcome, photographs } from "./pack.ts";

const near = (pixel: number[], expected: number[]) => pixel.every((value, at) => Math.abs(value - expected[at]!) < 12);

test.beforeEach(({ page }) => page.goto("/website-image-pack/"));

test("keeps rotation and transparency", async ({ page }) => {
  await addFiles(page, [edge("turned.jpg"), edge("clear.png")]);
  await make(page);
  await expect(outcome(page)).toHaveText("2 images are ready");
  const { images } = await exportPack(page);
  const [turned, clear] = images;
  // The camera stored this picture on its side: 900 × 600, to be shown as 600 × 900.
  expect(turned).toMatchObject({ width: 480, height: 720, metadata: [] });
  expect(clear).toMatchObject({ width: 480, height: 300, alpha: 0 });
});

test("fills transparent areas with white in JPEG", async ({ page }) => {
  await addFiles(page, [edge("clear.png")]);
  await page.getByRole("radio", { name: "JPEG" }).check();
  await expect(page.getByText("Transparent areas become white in JPEG.")).toBeVisible();
  await make(page);
  await expect(outcome(page)).toHaveText("1 image is ready");
  const { images } = await exportPack(page);
  expect(images[0]).toMatchObject({ name: "clear-480.jpg", format: "JPEG" });
  expect(near(images[0]!.corners[0]!, [255, 255, 255])).toBe(true);
});

test("writes PNG, custom widths and a custom name", async ({ page }) => {
  await addFiles(page, [edge("lossy.webp"), edge("palette-clear.png")]);
  for (const width of [960, 1600]) await page.getByRole("button", { name: `Remove ${width} px` }).click();
  await page.getByLabel("Add a width in pixels").fill("200");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("radio", { name: "PNG" }).check();
  await page.getByLabel("File names").fill("shop/{index}-{size}");
  await expect(page.getByText(/^Use only/)).toBeVisible();
  await page.getByLabel("File names").fill("shop/{index}-{width}x{height}");
  await make(page);
  const { images } = await exportPack(page);
  expect(images.map(({ name, format }) => [name, format])).toEqual([
    ["shop-1-200x125.png", "PNG"],
    ["shop-1-480x300.png", "PNG"],
    ["shop-2-200x125.png", "PNG"],
    ["shop-2-480x300.png", "PNG"],
  ]);
});

test("a picture that fails while running can be replaced without redoing the others", async ({ page }) => {
  await addFiles(page, [photographs[0]!, edge("no-pixels.jpg")]);
  await make(page);
  await expect(outcome(page)).toHaveText("3 images are ready");
  await expect(page.getByText("The browser could not open this picture.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try 3 images again" })).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choose another file" }).click()]);
  await chooser.setFiles(photographs[1]!);
  await page.getByRole("button", { name: "Make 3 images" }).click();
  await expect(outcome(page)).toHaveText("6 images are ready");
  await expect(page.getByText("Every photograph is complete.")).toBeVisible();
});

test("cancel keeps finished images, and the rest can be made later", async ({ page }) => {
  await addFiles(page, photographs);
  await make(page);
  await expect(page.getByTestId("progress")).toHaveText(/^[1-9]\d* of 46 checked/);
  const time = await page.evaluate(async () => {
    const cancel = [...document.querySelectorAll("button")].find((button) => button.textContent === "Cancel")!;
    const start = performance.now();
    cancel.click();
    while (!document.querySelector(".outcome")) await new Promise(requestAnimationFrame);
    return performance.now() - start;
  });
  expect(time).toBeLessThan(500);
  await expect(page.getByText("You stopped before the rest were made.")).toBeVisible();
  await page.getByRole("button", { name: /^Make the remaining/ }).click();
  await expect(outcome(page)).toHaveText("46 images are ready", { timeout: 30_000 });
});

test("a shared link carries the recipe and nothing else", async ({ page }) => {
  await page.getByLabel("Quality").fill("55");
  await page.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/recipes/");
  // Firefox and WebKit cannot grant clipboard access to a test, so the link is captured instead.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void (document.title = text) } }));
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  const link = await page.title();
  expect(new URL(link).search).toBe("");
  await page.goto("/settings/");
  await page.goto(link);
  await expect(page.getByText("Recipe “Website image pack” is ready to use.")).toBeVisible();
  await expect(page.getByLabel("Quality")).toHaveValue("55");
  expect(new URL(page.url()).hash).toBe("");
  await page.goto("/settings/");
  await page.goto("/website-image-pack/#recipe=broken");
  await expect(page.getByText("This recipe link is damaged")).toBeVisible();
});

test("deleting all data removes recipes, appearance and open files", async ({ page }) => {
  await page.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await addFiles(page, [photographs[0]!]);
  await expect(page.getByRole("heading", { name: "1 photograph" })).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Dark").check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Delete all DdotsKit data" }).click();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("All DdotsKit data was deleted from this browser.")).toBeVisible();
  expect(await page.evaluate(async () => [localStorage.length, (await indexedDB.databases()).length])).toEqual([0, 0]);
  await page.getByRole("link", { name: "Recipes" }).click();
  await expect(page.getByText("You have not saved a recipe yet.")).toBeVisible();
  await page.goto("/website-image-pack/");
  await expect(page.getByRole("heading", { name: "Which photographs do you want on your website?" })).toBeVisible();
});

test("files can be dropped anywhere on the page", async ({ page }) => {
  await expect(async () => {
    await page.evaluate(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(["not a picture"], "notes.txt", { type: "text/plain" }));
      for (const type of ["dragover", "drop"]) window.dispatchEvent(new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }));
    });
    // The page may still be starting, so a drop that arrives too early is repeated.
    await expect(page.getByText("This is not a JPEG, PNG or WebP image.").first()).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
});
