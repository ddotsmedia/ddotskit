import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { addFiles, chooseFiles, outcome, photographs } from "./pack.ts";

const settings = async (page: Page, site = "") => {
  await page.goto(`${site}/settings/`);
  await expect(page.getByRole("heading", { name: "Use without internet" })).toBeVisible();
};
const download = async (page: Page, studio: string) => {
  await page.getByRole("button", { name: `Download ${studio}` }).click();
  await expect(page.getByRole("button", { name: `Remove ${studio}` })).toBeVisible({ timeout: 25_000 });
};

test("a downloaded studio works without internet, and its worker stays blocked", async ({ page }) => {
  // A server of its own, which really stops. Playwright's offline switch does not reach the service worker in Firefox.
  const port = 4300 + test.info().workerIndex;
  const site = `http://localhost:${port}`;
  const server = spawn(process.execPath, ["scripts/serve.mjs", "out", String(port)]);
  const stop = async () => {
    if (server.exitCode !== null || server.signalCode !== null) return;
    server.kill("SIGKILL");
    await once(server, "exit");
  };
  try {
    await expect.poll(() => fetch(site).then(({ ok }) => ok, () => false)).toBe(true);
    await workOffline(page, site, stop);
  } finally {
    await stop();
  }
});
async function workOffline(page: Page, site: string, stop: () => Promise<void>) {
  await settings(page, site);
  await download(page, "Developer");
  await stop();
  await expect(fetch(site)).rejects.toThrow();
  // Straight to a tool that was never opened, with a full page load.
  await page.goto(`${site}/tools/json-to-csv/`);
  await page.getByLabel("Or paste your JSON here").fill('[{"a": 1}, {"a": 2}]');
  await page.getByRole("button", { name: "Use this text" }).click();
  await page.getByRole("button", { name: "Make 1 file" }).click();
  await expect(outcome(page)).toHaveText("1 file is ready");
  // The security rule is kept with the worker.
  const policy = await page.evaluate(async () => {
    const [name] = await caches.keys();
    const workers = (await (await caches.open(name!)).keys()).filter(({ url }) => url.endsWith(".worker.js"));
    return Promise.all(workers.map(async ({ url }) => (await fetch(url)).headers.get("content-security-policy")));
  });
  expect(policy.length).toBeGreaterThan(0);
  expect(new Set(policy)).toEqual(new Set(["default-src 'none'; script-src 'wasm-unsafe-eval'; connect-src 'none'"]));
  // A tool of another studio explains itself and offers what works.
  await page.goto(`${site}/ar/tools/merge-pdf/`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("أنت غير متصل");
  await page.goto(`${site}/tools/merge-pdf/`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You are not connected");
  await page.getByRole("link", { name: "Format JSON" }).click();
  await expect(page.getByRole("button", { name: "Choose JSON files" })).toBeEnabled();
}

test("studios can be removed one by one and with all other data", async ({ page }) => {
  await settings(page);
  const kept = () => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map(({ url }) => new URL(url).pathname)))).flat());
  await download(page, "Tables");
  await download(page, "Files");
  expect(await kept()).toEqual(expect.arrayContaining(["/tools/csv-to-excel/", "/tools/create-zip/"]));
  await page.getByRole("button", { name: "Remove Tables" }).click();
  await expect(page.getByRole("button", { name: "Download Tables" })).toBeEnabled();
  const left = await kept();
  expect(left).toContain("/tools/create-zip/");
  expect(left.filter((path) => /csv-to-excel|tables\./.test(path))).toEqual([]);
  await page.getByRole("button", { name: "Delete all DdotsKit data" }).click();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("button", { name: "Download Files" })).toBeEnabled();
  expect(await page.evaluate(async () => [(await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length, localStorage.length])).toEqual([0, 0, 0]);
});

test("favourite and recent tools come first", async ({ page }) => {
  await page.goto("/tools/");
  await expect(page.getByRole("heading", { name: "Image", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your tools" })).toHaveCount(0);
  await page.goto("/tools/rename-files/");
  await page.getByRole("button", { name: "Favourite" }).click();
  await page.goto("/tools/resize-images/");
  await addFiles(page, photographs.slice(0, 1));
  await expect(page.getByTestId("progress")).toHaveText("1 photograph will make 1 image");
  await page.getByRole("button", { name: "Remove all" }).click();
  for (const address of ["/", "/tools/"]) {
    await page.goto(address);
    await expect(page.locator("[data-own] li")).toHaveText(["Rename files", "Resize images"]);
  }
  await page.locator("[data-own]").getByRole("link", { name: "Rename files" }).click();
  await expect(page.getByRole("button", { name: "Favourite" })).toHaveAttribute("aria-pressed", "true");
  await chooseFiles(page, "Choose files", photographs.slice(0, 1));
});

test("the page itself carries its security rules, and the host check passes", async ({ page, baseURL }) => {
  const response = await page.goto("/tools/crop-images/");
  expect(response!.headers()["content-security-policy"]).toBe("frame-ancestors 'none'");
  // A script that is not part of DdotsKit does not run.
  const ran = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.intruder = true";
    document.head.append(script);
    return "intruder" in window;
  });
  expect(ran).toBe(false);
  const report = execFileSync("node", [fileURLToPath(new URL("../scripts/check-host.mjs", import.meta.url)), baseURL!], { encoding: "utf8" });
  expect(report).toContain("Everything is right");
});

test("without a domain, search engines are asked to stay away", () => {
  const read = (path: string) => readFileSync(new URL(`../out/${path}`, import.meta.url), "utf8");
  expect(read("robots.txt")).toBe("User-agent: *\nDisallow: /\n");
  expect(read("index.html")).toContain('<meta name="robots" content="noindex"/>');
});

test("a studio can be downloaded after the website changed while the page was open", async ({ page }) => {
  let outdated = true;
  await page.route("**/offline.json", async (route) => {
    if (!outdated) return route.continue();
    outdated = false;
    const list = await (await route.fetch()).json();
    list.version = "older";
    list.shared.files.push("/_next/static/gone.js");
    await route.fulfill({ json: list });
  });
  await page.goto("/settings/");
  await page.getByRole("button", { name: "Download Tables" }).click();
  await expect(page.getByRole("button", { name: "Remove Tables" })).toBeVisible({ timeout: 30_000 });
});
