import { execSync } from "node:child_process";
import { test } from "@playwright/test";

test.afterEach(async ({ page }) => {
  if (!["failed", "timedOut"].includes(test.info().status ?? "")) return;
  test.setTimeout(test.info().timeout + 60_000);
  const state = page.evaluate(() => `${document.querySelector("[data-testid=progress]")?.textContent} | visible=${document.visibilityState} | ${[...document.querySelectorAll(".dot-matrix__dot")].map((dot) => (dot as HTMLElement).dataset.status![0]).join("")}`).catch(String);
  console.log("STATE", test.info().title, await Promise.race([state, new Promise((resolve) => setTimeout(() => resolve("PAGE BLOCKED"), 5000))]));
  const pids = execSync("ps ax -o pid=,pcpu=,etime=,state=,command= | grep -iE 'WebContent|WebKit.GPU|Playwright' | grep -v grep || true", { encoding: "utf8" });
  console.log("LOAD", execSync("uptime", { encoding: "utf8" }), pids.split("\n").map((line) => line.slice(0, 170)).join("\n"));
  for (const line of pids.trim().split("\n").filter((line) => /WebContent|GPU/.test(line))) {
    console.log("SAMPLE", line.slice(0, 150));
    console.log(execSync(`sudo sample ${line.trim().split(/\s+/)[0]} 1 2>/dev/null | head -150 | cut -c1-190 || true`, { encoding: "utf8" }));
  }
});
