import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { addFiles, chooseFiles, edge, exportPack, make, outcome, photographs, python } from "./pack.ts";

/** Notes that WebKit and Firefox write as warnings while pdf.js draws. Neither is about the file. */
const isRoutine = (text: string) => text.startsWith("This document is not cross-origin isolated") || text.includes("The execution of microtasks on this page was reordered");
const secret = /photo-0|damaged|no-pixels|sesame|salaries|Haddad/;

/** Opens a page and waits for the owner's settings, which every page reads once and before any file is added. */
const open = (page: Page, address: string) => Promise.all([page.waitForResponse("**/site.json"), page.goto(address)]);

/** Records everything a page sends, writes to the console or stores. */
function watch(page: Page) {
  const requests: { method: string; url: string; body: string | null }[] = [];
  const messages: string[] = [];
  const faults: string[] = [];
  page.on("request", (request) => requests.push({ method: request.method(), url: request.url(), body: request.postData() }));
  page.on("console", (message) => {
    messages.push(message.text());
    // WebKit also writes routine notes, such as "Successfully preconnected".
    if (["warning", "error"].includes(message.type()) && !isRoutine(message.text())) faults.push(message.text());
  });
  page.on("pageerror", (error) => faults.push(error.message));
  return {
    requests,
    async check(before: number) {
      const own = requests.filter(({ url }) => !url.startsWith("blob:"));
      // Only DdotsKit's own program files may load after files are added.
      for (const { method, url, body } of requests.slice(before).filter((request) => own.includes(request))) {
        expect({ method, body }).toEqual({ method: "GET", body: null });
        expect(new URL(url).pathname).toMatch(/^\/(engine\/((files|pdf|tables|data|pdf-view|webp-encoder)\.[0-9a-f]{12}\.(worker\.js|wasm)|pdf-[\d.]+\/(cmaps|standard_fonts|wasm)\/[\w.-]+)|_next\/static\/[\w./~-]+)$/);
      }
      expect(JSON.stringify([own, messages, faults])).not.toMatch(secret);
      expect(faults).toEqual([]);
      // The name of the tool is the only thing that stays.
      expect(await page.evaluate(async () => [Object.keys(localStorage), sessionStorage.length, (await indexedDB.databases()).length, (await caches.keys()).length, document.cookie])).toEqual([["tools"], 0, 0, 0, ""]);
      const { favourites, recent } = JSON.parse((await page.evaluate(() => localStorage.getItem("tools")))!) as Record<string, string[]>;
      expect(favourites).toEqual([]);
      expect(recent!.every((name) => /^[a-z-]+$/.test(name) && !secret.test(name))).toBe(true);
    },
  };
}

test("nothing about a file leaves the page, the console or the browser's storage", async ({ page }) => {
  const watched = watch(page);
  await open(page, "/website-image-pack/");
  await expect(page.getByRole("button", { name: "Choose photographs" })).toBeVisible();
  const before = watched.requests.length;
  await addFiles(page, [...photographs.slice(0, 3), edge("damaged.jpg"), edge("no-pixels.jpg")]);
  await make(page);
  await expect(outcome(page)).toHaveText("9 images are ready", { timeout: 30_000 });
  await exportPack(page);
  await watched.check(before);
});

test("pasted text stays on the page", async ({ page }) => {
  const watched = watch(page);
  await open(page, "/tools/format-json/");
  await expect(page.getByRole("button", { name: "Choose JSON files" })).toBeEnabled();
  const before = watched.requests.length;
  await page.getByLabel("Or paste your JSON here").fill('{"salaries": {"Haddad": 1,}}');
  await page.getByRole("button", { name: "Use this text" }).click();
  await expect(page.getByText("Remove the comma after the last item.")).toBeVisible();
  await page.getByLabel("Allow comments and trailing commas").check();
  await page.getByRole("button", { name: "Make 1 file" }).click();
  await expect(outcome(page)).toHaveText("1 file is ready");
  await watched.check(before);
});

test("neither a PDF, its password nor a table leaves the page", async ({ page }) => {
  const watched = watch(page);
  const [locked, table] = [test.info().outputPath("salaries.pdf"), test.info().outputPath("salaries.csv")];
  mkdirSync(dirname(locked), { recursive: true });
  python("make_document.py", "locked", locked);
  writeFileSync(table, "id,name\n1,Haddad\n1,Haddad\n");
  await open(page, "/tools/merge-pdf/");
  await expect(page.getByRole("button", { name: "Choose PDF files" })).toBeEnabled();
  let before = watched.requests.length;
  await chooseFiles(page, "Choose PDF files", [locked]);
  await page.getByLabel("Password for this file").fill("sesame");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.locator(".thumb canvas[data-drawn]")).toHaveCount(2);
  await page.getByRole("button", { name: "Make 1 file" }).click();
  await expect(outcome(page)).toHaveText("1 file is ready");
  await watched.check(before);
  await open(page, "/tools/remove-duplicate-rows/");
  await expect(page.getByRole("button", { name: "Choose CSV or Excel files" })).toBeEnabled();
  before = watched.requests.length;
  await chooseFiles(page, "Choose CSV or Excel files", [table]);
  await page.getByRole("button", { name: "Make 1 file" }).click();
  await expect(outcome(page)).toHaveText("1 file is ready");
  await watched.check(before);
});

for (const kind of ["files", "pdf", "tables", "data", "pdf-view"]) {
  test(`the browser blocks the ${kind} worker from the network`, async ({ page, request }) => {
    // A worker of the test's own, because the page stops its workers as soon as they have finished.
    const file = readdirSync(new URL("../out/engine", import.meta.url)).find((name) => name.startsWith(`${kind}.`) && name.endsWith(".worker.js"))!;
    await page.goto("/website-image-pack/");
    const [worker, response] = await Promise.all([
      page.waitForEvent("worker"),
      request.get(`/engine/${file}`),
      page.evaluate((address) => void Object.assign(window, { kept: new Worker(address) }), `/engine/${file}`),
    ]);
    expect(await worker.evaluate(() => fetch("/leak").then(() => "sent", () => "blocked"))).toBe("blocked");
    expect(await (await request.get("/leaks")).json()).toBe(0);
    expect(response.headers()["content-security-policy"]).toBe("default-src 'none'; script-src 'wasm-unsafe-eval'; connect-src 'none'");
  });
}
