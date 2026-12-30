import "./sampling.ts";
import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { addFiles, edge, exportPack, make, outcome, photographs } from "./pack.ts";

test("nothing about a file leaves the page, the console or the browser's storage", async ({ page }) => {
  const requests: { method: string; url: string; body: string | null }[] = [];
  const messages: string[] = [];
  const faults: string[] = [];
  page.on("request", (request) => requests.push({ method: request.method(), url: request.url(), body: request.postData() }));
  page.on("console", (message) => {
    messages.push(message.text());
    // WebKit also writes routine notes, such as "Successfully preconnected".
    if (["warning", "error"].includes(message.type())) faults.push(message.text());
  });
  page.on("pageerror", (error) => faults.push(error.message));

  await page.goto("/website-image-pack/");
  await expect(page.getByRole("button", { name: "Choose photographs" })).toBeVisible();
  const before = requests.length;
  await addFiles(page, [...photographs.slice(0, 3), edge("damaged.jpg"), edge("no-pixels.jpg")]);
  await make(page);
  await expect(outcome(page)).toHaveText("9 images are ready", { timeout: 30_000 });
  await exportPack(page);

  // Only DdotsKit's own program files may load after files are added.
  for (const { method, url, body } of requests.slice(before).filter(({ url }) => !url.startsWith("blob:"))) {
    expect({ method, body }).toEqual({ method: "GET", body: null });
    expect(new URL(url).pathname).toMatch(/^\/(engine\/(pack|webp-encoder)\.[0-9a-f]{12}\.(worker\.js|wasm)|_next\/static\/[\w./~-]+)$/);
  }
  const everything = JSON.stringify([requests.filter(({ url }) => !url.startsWith("blob:")), messages, faults]);
  expect(everything).not.toMatch(/photo-0|damaged|no-pixels/);
  expect(faults).toEqual([]);
  expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length, document.cookie])).toEqual([0, 0, 0, ""]);
});

test("the browser blocks the image worker from the network", async ({ page, request }) => {
  // A worker of the test's own, because the page stops its workers as soon as they have finished.
  const file = readdirSync(new URL("../out/engine", import.meta.url)).find((name) => name.endsWith(".worker.js"))!;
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
