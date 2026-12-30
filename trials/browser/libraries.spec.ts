import { expect, test, type Page } from "@playwright/test";
import { textCells } from "../reconciliation.ts";

function runInWorker(page: Page, task: string) {
  return page.evaluate(
    (task) =>
      new Promise<unknown>((resolve, reject) => {
        const worker = new Worker("/libraries.worker.js");
        worker.onmessage = ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data.value));
        worker.onerror = (event) => reject(new Error(event.message || "The worker did not start"));
        worker.postMessage({ task });
      }),
    task,
  );
}

test.beforeEach(({ page }) => page.goto("/"));

test("a static page works when only fingerprinted scripts may run", async ({ page }) => {
  await page.getByRole("button").click();
  await expect(page.getByRole("button")).toHaveText("Clicked 1");
  const injected = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.injected = true";
    document.head.append(script);
    return "injected" in window;
  });
  expect(injected).toBe(false);
});

test("a processing worker cannot reach the network", async ({ page }) => {
  const leaks = () => page.evaluate(() => fetch("/leaks").then((response) => response.json() as Promise<number>));
  await page.evaluate(() => fetch("/leak"));
  const before = await leaks();
  expect(before).toBeGreaterThan(0);

  expect(await runInWorker(page, "network")).toEqual({
    fetch: "blocked",
    xhr: "blocked",
    eventSource: "blocked",
    socket: "blocked",
    importScripts: "blocked",
    eval: "blocked",
  });
  // The page itself can still reach the server, so the count proves the worker sent nothing.
  expect(await leaks()).toBe(before);
});

test("the WebAssembly encoder writes real WebP inside the isolated worker", async ({ page, browserName }, info) => {
  const result = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(480, 320);
    const context = canvas.getContext("2d")!;
    const gradient = context.createLinearGradient(0, 0, 480, 320);
    gradient.addColorStop(0, "#171636");
    gradient.addColorStop(1, "#89ffde");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 480, 320);
    const native = await canvas.convertToBlob({ type: "image/webp", quality: 0.82 });
    const wasm = await WebAssembly.compileStreaming(fetch("/webp_enc.wasm"));
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const worker = new Worker("/libraries.worker.js");
      worker.onmessage = ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data.value));
      worker.onerror = (event) => reject(new Error(event.message));
      worker.postMessage({ task: "webp", input: { wasm, image: context.getImageData(0, 0, 480, 320) } });
    });
    const decoded = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
    const signature = new TextDecoder("latin1").decode(bytes.slice(0, 12));
    return { nativeType: native.type, signature, width: decoded.width, height: decoded.height };
  });
  info.annotations.push({ type: "canvas WebP", description: `${browserName}: ${result.nativeType}` });
  expect(result.signature).toMatch(/^RIFF.{4}WEBP$/s);
  expect([result.width, result.height]).toEqual([480, 320]);
  // Only WebKit on macOS shares Apple's image encoders with Safari. WebKit on Linux can write WebP.
  if (browserName === "webkit" && process.platform === "darwin") expect(result.nativeType).toBe("image/png");
});

test("Excel text survives a round trip in the worker", async ({ page }) => {
  const [sheet] = (await runInWorker(page, "excel")) as { data: unknown[][] }[];
  expect(sheet!.data.map((row) => row[0])).toEqual(textCells);
});

test("an encrypted PDF opens, reorders and rotates in the worker", async ({ page }) => {
  expect(await runInWorker(page, "pdf")).toEqual([[300, 0], [100, 0], [200, 90]]);
});
