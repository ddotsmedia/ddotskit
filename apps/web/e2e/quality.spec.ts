import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addFiles, edge, make, outcome, photographs } from "./pack.ts";

const tools = ["resize-images", "crop-images", "convert-images", "compress-images", "rename-files", "find-duplicate-files", "create-zip", "extract-zip", "merge-pdf", "split-pdf", "rotate-pdf", "reorder-pdf", "csv-to-excel", "excel-to-csv", "remove-duplicate-rows", "compare-tables", "format-json", "validate-json", "compare-json", "json-to-csv", "image-palette", "contrast-checker", "favicon-generator", "social-media-images", "rotate-images", "watermark-images", "file-checksums", "images-to-pdf", "number-pdf-pages", "protect-pdf", "remove-pdf-password", "join-tables", "split-table", "choose-columns", "encode-text", "qr-code", "clean-table", "summary-table", "compare-text", "decode-token", "colour-scale", "photo-details", "adjust-images", "split-file", "join-files", "hash-text", "css-gradient"];
const pages = ["/", "/tools/", "/website-image-pack/", ...tools.map((slug) => `/tools/${slug}/`), "/recipes/", "/privacy/", "/settings/", "/offline/", "/legal/"];

async function expectAccessible(page: Page) {
  // Colours must be measured after movement has finished.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(" ")) }))).toEqual([]);
}
const expectNoSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test.describe.configure({ mode: "parallel" });

const partSize = 8;
for (const [colorScheme, prefix] of [["light", ""], ["dark", "/ar"], ["dark", ""], ["light", "/ar"]] as const) {
  for (let from = 0; from < pages.length; from += partSize) {
    test(`pages ${from + 1} to ${Math.min(from + partSize, pages.length)} are accessible and fit a phone, ${colorScheme}${prefix}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: 360, height: 740 });
      for (const address of pages.slice(from, from + partSize).map((path) => `${prefix}${path}`)) {
        await page.goto(address);
        await expect(page.locator("html")).toHaveAttribute("dir", address.startsWith("/ar/") ? "rtl" : "ltr");
        await expectAccessible(page);
        await expectNoSideways(page);
      }
    });
  }
}

// These take no files. The tests of their pages above already see them.
const withoutFiles = ["contrast-checker", "encode-text", "qr-code", "compare-text", "decode-token", "colour-scale", "hash-text", "css-gradient"];
for (const slug of tools.filter((slug) => !withoutFiles.includes(slug))) {
  test(`${slug} is accessible with sample files open`, async ({ page }) => {
    await page.goto(`/tools/${slug}/`);
    await page.getByRole("button", { name: "Try it with sample files" }).click();
    const primary = page.locator(".actions .primary");
    if (slug === "rotate-pdf") {
      await page.getByRole("button", { name: "Select all" }).click();
      await page.getByRole("button", { name: "Turn right" }).click();
    }
    if (slug === "protect-pdf") for (const label of ["Password", "The same password again"]) await page.getByLabel(label, { exact: true }).fill("dots 2026");
    if (slug === "split-file") await page.getByRole("radio", { name: "KB" }).check();
    if (slug === "remove-pdf-password") {
      await page.getByLabel("Password for this file").fill("dots");
      await page.getByRole("button", { name: "Unlock" }).click();
    }
    await expect(primary).toBeEnabled();
    await expectAccessible(page);
    await page.setViewportSize({ width: 360, height: 740 });
    await expectNoSideways(page);
    if (!/^(Make|Extract)/.test((await primary.textContent())!)) return;
    await primary.click();
    await expect(outcome(page)).toHaveText(/ready$/);
    await expectAccessible(page);
    await expectNoSideways(page);
  });
}

test("an error in JSON is accessible, and so is the box that corrects it", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/tools/format-json/");
  await expect(page.getByRole("button", { name: "Choose JSON files" })).toBeEnabled();
  await page.getByLabel("Or paste your JSON here").fill('{"a": 1 "b": 2}');
  await page.getByRole("button", { name: "Use this text" }).click();
  await expect(page.getByText("A comma is missing before this.")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Edit text of pasted.json" }).click();
  await expect(page.getByLabel("Edit text")).toHaveValue('{"a": 1 "b": 2}');
  await expectAccessible(page);
  await expectNoSideways(page);
});

test("a finished QR code and its Wi-Fi form are accessible", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/tools/qr-code/");
  await page.getByRole("radio", { name: "Wi-Fi" }).check();
  await page.getByLabel("Network name").fill("Guests");
  await expect(page.getByAltText("The finished QR code")).toBeVisible();
  await expectAccessible(page);
  await expectNoSideways(page);
});

test("a text comparison and a decoded token are accessible", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/tools/compare-text/");
    await page.getByLabel("Earlier text").fill("one\ntwo words here");
    await page.getByLabel("Later text").fill("one\ntwo other words here\nthree");
    await expect(page.locator(".lines mark").first()).toBeVisible();
    await expectAccessible(page);
    await expectNoSideways(page);
    await page.goto("/tools/decode-token/");
    await page.getByLabel("Token", { exact: true }).fill("eyJhbGciOiJub25lIn0.eyJleHAiOjF9.");
    await expect(page.getByText("This token has ended")).toBeVisible();
    await expectAccessible(page);
    await expectNoSideways(page);
  }
});

test("the workspace and results are accessible with files open", async ({ page }) => {
  await page.goto("/website-image-pack/");
  await addFiles(page, [...photographs.slice(0, 2), edge("damaged.jpg")]);
  await expect(page.getByTestId("progress")).toHaveText("2 photographs will make 6 images");
  await expectAccessible(page);
  await make(page);
  await expect(outcome(page)).toHaveText("6 images are ready");
  await expect(outcome(page)).toBeFocused();
  await expectAccessible(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await expectAccessible(page);
  await expectNoSideways(page);
});

test("the whole workflow works from the keyboard", async ({ page, browserName }) => {
  // Safari's default keyboard setting skips buttons, which Playwright's WebKit copies.
  test.skip(browserName === "webkit", "WebKit moves between buttons only with a system setting");
  await page.goto("/website-image-pack/");
  await addFiles(page, photographs.slice(0, 2));
  await expect(page.getByRole("button", { name: "Make 6 images" })).toBeEnabled();
  const press = async (name: RegExp) => {
    for (let presses = 0; presses < 60; presses++) {
      await page.keyboard.press("Tab");
      const label = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "");
      if (name.test(label)) return page.keyboard.press("Enter");
    }
    throw new Error(`Could not reach ${name}`);
  };
  await press(/^Make 6 images$/);
  await expect(outcome(page)).toHaveText("6 images are ready");
  const download = page.waitForEvent("download");
  await press(/^Export ZIP$/);
  expect((await download).suggestedFilename()).toBe("website-images.zip");
});

test("pages stay within their JavaScript budgets", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Transfer sizes come from Chromium's network log");
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.setCacheDisabled", { cacheDisabled: true });
  const scripts = new Set<string>();
  let bytes = 0;
  session.on("Network.responseReceived", ({ requestId, type }) => type === "Script" && scripts.add(requestId));
  session.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    if (scripts.has(requestId)) bytes += encodedDataLength;
  });
  for (const [address, budget] of [["/", 200_000], ["/website-image-pack/", 230_000], ["/tools/crop-images/", 230_000], ["/tools/merge-pdf/", 230_000], ["/tools/compare-tables/", 230_000], ["/tools/qr-code/", 230_000], ["/tools/protect-pdf/", 230_000]] as const) {
    bytes = 0;
    await page.goto(address, { waitUntil: "networkidle" });
    test.info().annotations.push({ type: "weight", description: `${address} ${Math.round(bytes / 1000)} kB` });
    console.log(`${address} loads ${Math.round(bytes / 1000)} kB of JavaScript`);
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThan(budget);
  }
});

test("a missing page answers in both languages", async ({ page }) => {
  const response = await page.goto("/nothing-here/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "هذه الصفحة غير موجودة" })).toBeVisible();
});
