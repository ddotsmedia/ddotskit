/* global console, fetch */
// Checks that a host serves the finished website as intended: node scripts/check-host.mjs https://example.com
// It only reads public pages of the address that is given.
import { headersFor, isProtected } from "./policy.mjs";

const [address] = process.argv.slice(2);
if (!address) throw new Error("Give the address of the website");
const wrong = [];
const get = (path) => fetch(new URL(path, address), { redirect: "manual" });
const expect = (condition, text) => void (condition || wrong.push(text));

async function headers(path, type) {
  const response = await get(path);
  expect(response.status === 200, `${path} answers ${response.status}`);
  expect(response.headers.get("content-type")?.startsWith(type), `${path} is sent as ${response.headers.get("content-type")}, not ${type}`);
  for (const [name, value] of Object.entries(headersFor(path))) expect(response.headers.get(name) === value, `${path} needs the header ${name}: ${value}. It has: ${response.headers.get(name)}`);
  return response;
}
for (const page of ["/", "/ar/", "/tools/", "/tools/merge-pdf/", "/privacy/"]) {
  const html = await (await headers(page, "text/html")).text();
  expect(isProtected(html), `${page} has lost its own security rules`);
  // Some hosts add scripts for statistics or speed. The rules block them, and the promise on the privacy page forbids them.
  for (const [, source] of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)) expect(source.startsWith("/_next/"), `${page} loads a script that is not ours: ${source}`);
}
const list = await (await headers("/offline.json", "application/json")).json();
await headers("/site.json", "application/json");
await headers("/sw.js", "text/javascript");
const engine = [...new Set(Object.values(list.studios).flatMap(({ files }) => files))].filter((file) => /^\/engine\/[^/]+$/.test(file));
for (const file of engine) await headers(file, file.endsWith(".wasm") ? "application/wasm" : "text/javascript");
await headers(list.shared.files.find((file) => file.endsWith(".js") && file.startsWith("/_next/static/")), "text/javascript");
expect((await get("/this-page-does-not-exist/")).status === 404, "A missing page must answer 404");
if (new URL(address).protocol === "https:") {
  const plain = await fetch(address.replace("https:", "http:"), { redirect: "manual" }).catch(() => undefined);
  expect(!plain || (plain.status >= 300 && plain.status < 400 && plain.headers.get("location")?.startsWith("https:")), "http:// must lead to https://");
}
console.log(wrong.length === 0 ? "Everything is right" : wrong.join("\n"));
process.exitCode = wrong.length === 0 ? 0 : 1;
