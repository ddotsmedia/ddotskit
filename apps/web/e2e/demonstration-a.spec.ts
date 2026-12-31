import { expect, test } from "@playwright/test";
import { addFiles, chooseFiles, edge, expectDemonstrationA, exportPack, make, outcome, photographs } from "./pack.ts";

test.setTimeout(90_000);

test("20 photographs become 46 checked images", async ({ page }) => {
  await page.goto("/");
  await chooseFiles(page, "Choose files", photographs);
  await page.getByRole("button", { name: "Website image pack" }).click();
  await expect(page).toHaveURL(/website-image-pack/);
  await expect(page.getByTestId("progress")).toHaveText("20 photographs will make 46 images");
  await make(page);
  await expect(outcome(page)).toHaveText("46 images are ready", { timeout: 60_000 });
  const pack = await exportPack(page);
  expectDemonstrationA(pack);
  expect(pack.manifest.failed).toEqual([]);
});

test("a saved recipe runs again on new files, and a damaged file spoils nothing", async ({ page }) => {
  await page.goto("/website-image-pack/");
  await page.getByLabel("Recipe name").fill("Shop pictures");
  await page.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();

  await page.goto("/recipes/");
  await expect(page.getByText("480, 960, 1600 px, WebP, quality 82")).toBeVisible();
  await page.getByRole("link", { name: "Open", exact: true }).click();
  await expect(page.getByText("Recipe “Shop pictures” is ready to use.")).toBeVisible();

  await addFiles(page, [...photographs, edge("damaged.jpg")]);
  await make(page);
  await expect(outcome(page)).toHaveText("46 images are ready", { timeout: 60_000 });
  await expect(page.getByText("One file needs your attention.")).toBeVisible();
  await expect(page.getByText("This file is damaged and has no readable picture.")).toHaveCount(1);
  const pack = await exportPack(page);
  expectDemonstrationA(pack);
  expect(pack.manifest.failed).toEqual([{ sourceName: "damaged.jpg", reason: "damaged" }]);
  expect(pack.manifest.recipe.name).toBe("Shop pictures");
});
