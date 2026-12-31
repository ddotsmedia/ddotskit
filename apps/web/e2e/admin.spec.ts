import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";

const password = "three dots in a row";

interface Pair {
  admin: string;
  website: string;
  data: string;
}
/** An admin panel and a website that reads its settings, both with an empty start. */
const test = base.extend<{ pair: Pair }>({
  // eslint-disable-next-line no-empty-pattern
  pair: async ({}, use, info) => {
    const data = info.outputPath("data");
    const [admin, website] = [4500 + info.parallelIndex, 4600 + info.parallelIndex];
    const running: ChildProcess[] = [
      spawn(process.execPath, [fileURLToPath(new URL("../../admin/src/main.ts", import.meta.url))], { env: { ...process.env, ADMIN_DATA: data, ADMIN_PORT: String(admin), ADMIN_WEBSITE: `http://localhost:${website}` }, stdio: ["ignore", "ignore", "inherit"] }),
      spawn(process.execPath, ["scripts/serve.mjs", "out", String(website), join(data, "public/site.json")]),
    ];
    try {
      const pair = { admin: `http://localhost:${admin}`, website: `http://localhost:${website}`, data };
      for (const address of [`${pair.admin}/setup`, `${pair.website}/site.json`]) await expect.poll(() => fetch(address).then(({ ok }) => ok, () => false), { timeout: 15_000 }).toBe(true);
      await use(pair);
    } finally {
      await Promise.all(running.map((server) => new Promise((done) => (server.once("exit", done), server.kill("SIGKILL")))));
    }
  },
});

async function setUp(page: Page, { admin, data }: Pair) {
  await page.goto(admin);
  await page.getByLabel("Setup code").fill(JSON.parse(readFileSync(join(data, "setup-code.txt"), "utf8")) as string);
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("The same password again").fill(password);
  await page.getByRole("button", { name: "Set the password" }).click();
  await signIn(page);
}
async function signIn(page: Page, word = password) {
  await page.getByLabel("Password", { exact: true }).fill(word);
  await page.getByRole("button", { name: "Sign in" }).click();
}
const open = (page: Page, name: string) => page.getByRole("navigation").getByRole("link", { name }).click();
const publish = async (page: Page) => {
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published. People see it")).toBeVisible();
};

test("tools that the owner switches off, orders and features change on the website", async ({ page, pair }) => {
  await setUp(page, pair);
  await expect(page.getByRole("heading", { name: "The website shows your latest settings" })).toBeVisible();
  await open(page, "Tools");
  await page.getByRole("switch", { name: "Resize images" }).uncheck({ force: true });
  await page.getByRole("button", { name: "Feature Merge PDF files" }).click();
  await page.getByRole("button", { name: "Feature QR code" }).click();
  await page.getByRole("button", { name: "Move QR code generator up" }).first().click();
  await page.getByRole("button", { name: "Move Convert images up" }).click();
  await publish(page);
  await expect(page.getByRole("switch", { name: "Resize images" })).not.toBeChecked();

  await page.goto(`${pair.website}/tools/`);
  await expect(page.locator("[data-featured] li")).toHaveCount(2);
  expect(await page.locator("[data-featured] li").evaluateAll((rows) => rows.map((row) => (row as HTMLElement).dataset.slug))).toEqual(["qr-code", "merge-pdf"]);
  await expect(page.getByRole("link", { name: "Resize images" })).toHaveCount(0);
  const image = page.locator("section", { has: page.getByRole("heading", { name: "Image", exact: true }) }).locator("li");
  expect(await image.evaluateAll((rows) => rows.slice(0, 3).map((row) => (row as HTMLElement).dataset.slug))).toEqual(["website-image-pack", "convert-images", "crop-images"]);
  await page.getByRole("searchbox").fill("resize");
  await expect(page.locator('[data-slug="resize-images"]')).toHaveCount(0);
  await page.goto(`${pair.website}/ar/tools/resize-images/`);
  await expect(page.getByText("هذه الأداة متوقفة حاليًا")).toBeVisible();
  await expect(page.getByRole("button", { name: "اختر الصور" })).toHaveCount(0);

  await page.goto(`${pair.admin}/history`);
  await expect(page.getByText("Switched off Resize images. Featured QR code generator, Merge PDF files. Changed the order of tools")).toBeVisible();
  await open(page, "Tools");
  await page.getByRole("switch", { name: "Resize images" }).check({ force: true });
  await publish(page);
  await open(page, "History");
  await page.getByRole("button", { name: "Go back to version 1" }).click();
  await expect(page.getByText("The older settings are published again.")).toBeVisible();
  await page.goto(`${pair.website}/tools/resize-images/`);
  await expect(page.getByText("This tool is switched off for now")).toBeVisible();
});

test("an announcement, contact details and terms appear in both languages as plain text", async ({ page, pair }) => {
  await setUp(page, pair);
  await open(page, "Announcement");
  await page.getByLabel("Announcement in English").fill("New <b>tools</b> are here");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Add the Arabic text too.")).toBeVisible();
  await expect(page.getByLabel("Announcement in English")).toHaveValue("New <b>tools</b> are here");
  await page.getByLabel("Announcement in Arabic").fill("أدوات جديدة");
  await page.getByLabel("Link (optional)").fill("/tools/");
  await publish(page);
  await open(page, "Contact and terms");
  await page.getByLabel("Email address").fill("hello@example.com");
  for (const [label, text] of [["Terms in English", "# Use\nBe kind.\n\nSecond part."], ["Terms in Arabic", "# الاستخدام\nكن لطيفًا."]] as const) await page.getByLabel(label).fill(text);
  await publish(page);

  await page.setViewportSize({ width: 360, height: 740 });
  for (const [address, notice, more] of [["/", "New <b>tools</b> are here", "Read more"], ["/ar/", "أدوات جديدة", "اقرأ المزيد"]] as const) {
    await page.goto(pair.website + address);
    await expect(page.locator(".site-notice")).toContainText(notice);
    await expect(page.getByRole("link", { name: more })).toHaveAttribute("href", `${address}tools/`);
    await expectGood(page);
    await page.getByRole("contentinfo").getByRole("link").first().click();
    await expect(page.getByRole("link", { name: "hello@example.com" })).toHaveAttribute("href", "mailto:hello@example.com");
    await expectGood(page);
  }
  await page.goto(`${pair.website}/legal/`);
  await expect(page.locator(".legal h3")).toHaveText("Use");
  await expect(page.locator(".legal section").last().locator("p")).toHaveText(["Be kind.", "Second part."]);

  await page.goto(`${pair.admin}/announcement`);
  await page.getByRole("button", { name: "Take it down" }).click();
  await expect(page.getByText("None is published.")).toBeVisible();
  await page.goto(pair.website);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Contact and terms" })).toBeVisible();
  await expect(page.locator(".site-notice")).toHaveCount(0);
});

test("a downloaded studio keeps the last settings for use without internet", async ({ page, pair }) => {
  await setUp(page, pair);
  await page.goto(`${pair.website}/settings/`);
  await page.getByRole("button", { name: "Download Developer" }).click();
  await expect(page.getByRole("button", { name: "Remove Developer" })).toBeVisible({ timeout: 25_000 });
  await page.goto(`${pair.admin}/tools`);
  await page.getByRole("switch", { name: "Text hash" }).uncheck({ force: true });
  await publish(page);
  await page.goto(`${pair.website}/tools/`);
  await expect(page.getByRole("link", { name: "Text hash" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () => ((await (await caches.match("/site.json"))!.json()) as { off: string[] }).off)).toEqual(["hash-text"]);
});

test("nobody gets in without the password, and other websites cannot send changes", async ({ page, pair, request }) => {
  await setUp(page, pair);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  const [cookie] = await page.context().cookies(pair.admin);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict" });
  const session = { cookie: `${cookie!.name}=${cookie!.value}` };
  const send = (path: string, headers: Record<string, string>, form: Record<string, string> = { revision: "0", on: "crop-images" }) => request.post(pair.admin + path, { headers, form, maxRedirects: 0 });
  // A session alone is not enough. The form must come from the panel.
  for (const headers of [session, { ...session, origin: "https://example.com" }, { ...session, origin: "null" }]) expect((await send("/tools", headers)).status()).toBe(403);
  // The panel's address alone is not enough either.
  for (const path of ["/tools", "/announcement", "/details", "/history", "/password"]) {
    expect((await send(path, { origin: pair.admin })).status()).toBe(401);
    expect((await request.get(pair.admin + path, { maxRedirects: 0 })).headers().location).toBe("/sign-in");
  }
  expect((await request.get(`${pair.admin}/`, { headers: { ...session, host: "example.com" }, maxRedirects: 0 })).status()).toBe(308);
  for (const path of ["/assets/../src/main.ts", "/assets/%2e%2e/data/account.json", "/data/account.json"]) expect(await (await request.get(pair.admin + path, { headers: session })).text()).toBe("There is no such page.");
  expect(JSON.parse(readFileSync(join(pair.data, "public/site.json"), "utf8"))).toMatchObject({ revision: 0, off: [] });
  expect((await send("/tools", { ...session, origin: pair.admin })).headers().location).toBe("/tools?done=published");
  // A second window that still shows the older settings does not overwrite the new ones by accident.
  expect((await send("/tools", { ...session, origin: pair.admin })).status()).toBe(409);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect((await request.get(`${pair.admin}/`, { headers: session, maxRedirects: 0 })).headers().location).toBe("/sign-in");
  await signIn(page, "not the password");
  await expect(page.getByText("This password is not right.")).toBeVisible();
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
});

async function expectGood(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(" ")) }))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
test("every page of the panel is accessible and fits a phone", async ({ page, pair }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(pair.admin);
  await expectGood(page);
  await setUp(page, pair);
  for (const name of ["Overview", "Tools", "Announcement", "Contact and terms", "History", "Password"]) {
    await open(page, name);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expectGood(page);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "Tools");
  await page.getByRole("button", { name: "Feature Merge PDF files" }).click();
  await expectGood(page);
});
