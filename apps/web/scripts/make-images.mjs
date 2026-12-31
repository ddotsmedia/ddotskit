/* global document */
// Draws the app icons and the pictures shown when a link is shared. Run it again only when the design changes.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const font = (path) => `data:font/woff2;base64,${readFileSync(file(`node_modules/${path}`)).toString("base64")}`;
const dots = readFileSync(file("public/icon.svg"), "utf8").match(/<g [\s\S]*<\/g>/)[0];
const icon = (space) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-space} ${-space} ${32 + 2 * space} ${32 + 2 * space}" style="display:block;width:100vw;height:100vh;background:#171636">${dots}</svg>`;
const row = (count, size) => `<div style="display:flex;gap:${46 - size}px;align-items:center">${`<i style="width:${size}px;height:${size}px"></i>`.repeat(count)}</div>`;
const share = (direction, lines, note) => `<style>
@font-face{font-family:T;src:url(${font("@fontsource-variable/anek-latin/files/anek-latin-latin-wght-normal.woff2")});font-weight:100 800}
@font-face{font-family:A;src:url(${font("@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2")});font-weight:600}
body{margin:0;width:1200px;height:630px;box-sizing:border-box;padding:68px 76px;display:flex;flex-direction:column;justify-content:space-between;background:#171636;color:#f1f0fb;font-family:T,A}
i{border-radius:50%;background:#89ffde;flex:none}b{display:flex;align-items:center;gap:9px;font-size:42px;direction:ltr;align-self:start}
h1{margin:0;font-size:${direction === "rtl" ? 74 : 94}px;line-height:${direction === "rtl" ? 1.4 : 1.02};letter-spacing:${direction === "rtl" ? 0 : -0.03}em;font-weight:${direction === "rtl" ? 600 : 700}}p{margin:0;font-size:31px;color:#b4b2d6;font-weight:600}
</style><body dir="${direction}"><b><i style="width:9px;height:9px"></i><i style="width:13px;height:13px"></i><i style="width:20px;height:20px"></i>ddotskit</b><h1>${lines.join("<br>")}</h1><div style="display:grid;gap:16px">${row(20, 11)}${row(16, 21)}${row(10, 34)}</div><p>${note}</p>`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
async function draw(name, width, height, html) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<!doctype html><style>body{margin:0}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file(`public/icons/${name}.png`) });
  await page.close();
}
await draw("icon-192", 192, 192, icon(0));
await draw("icon-512", 512, 512, icon(0));
// Phones cut this one to a circle or another shape.
await draw("icon-maskable-512", 512, 512, icon(5));
await draw("apple-touch-icon", 180, 180, icon(1));
await draw("share-en", 1200, 630, share("ltr", ["Set it up once.", "Run it on every file."], "Image, PDF, table, JSON and file tools that run on your device"));
await draw("share-ar", 1200, 630, share("rtl", ["جهّزها مرة واحدة،", "وطبّقها على كل ملف."], "أدوات للصور وPDF والجداول وJSON والملفات تعمل على جهازك"));
await browser.close();
