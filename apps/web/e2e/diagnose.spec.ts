import { execSync } from "node:child_process";
import { test } from "@playwright/test";
import { addFiles, edge, make, photographs } from "./pack.ts";

test.setTimeout(80_000);
test("stall", async ({ page }) => {
  const log: string[] = [];
  const start = Date.now();
  const note = (text: string) => log.push(`${Date.now() - start} ${text}`);
  if (test.info().repeatEachIndex % 2 === 0) page.on("request", (request) => note(`request ${request.url().slice(0, 90)}`));
  page.on("requestfinished", (request) => note(`done ${request.url().slice(0, 60)}`));
  page.on("worker", () => note("worker"));
  page.on("crash", () => note("crash"));
  page.on("console", (message) => note(`console ${message.text()}`));
  await page.goto("/website-image-pack/");
  await addFiles(page, [...photographs.slice(0, 3), edge("damaged.jpg"), edge("no-pixels.jpg")]);
  await make(page);
  note("make clicked");
  const ok = await page.waitForSelector(".outcome", { timeout: 15_000 }).then(() => true, () => false);
  note(ok ? "finished" : "STALLED");
  if (ok) return;
  const alive = await Promise.race([page.evaluate(() => [...document.querySelectorAll(".dot-matrix__dot")].map((dot) => (dot as HTMLElement).dataset.status).join(" ")), new Promise((resolve) => setTimeout(() => resolve("PAGE BLOCKED"), 4000))]);
  note(String(alive));
  console.log(log.join("\n"));
  const pids = execSync("ps ax -o pid=,pcpu=,command= | grep -iE 'WebContent|WebKit.GPU' | grep -v grep || true", { encoding: "utf8" });
  console.log(pids);
  for (const line of pids.trim().split("\n")) {
    const pid = line.trim().split(/\s+/)[0];
    console.log(execSync(`sudo sample ${pid} 1 2>/dev/null | head -170 | cut -c1-200 || true`, { encoding: "utf8" }));
  }
  throw new Error("stalled");
});
