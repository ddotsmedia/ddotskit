// Completes the exported website: security rules, offline use, headers for the host, and files for search engines.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { headerRules, protect } from "./policy.mjs";

const list = (folder) => readdirSync(folder, { recursive: true }).map((path) => path.split(sep).join("/")).filter((path) => statSync(join(folder, path)).isFile()).sort();

/** The workers that the tools of a studio need. The files worker also packs every ZIP. */
const workers = { image: ["files", "webp-encoder"], files: ["files"], pdf: ["pdf", "pdf-view", "pdf-", "files"], tables: ["tables", "files"], developer: ["data", "files"], design: ["files", "webp-encoder"] };

export function finish(out, siteUrl) {
  const pages = list(out).filter((path) => path.endsWith(".html"));
  for (const page of pages) writeFileSync(join(out, page), protect(readFileSync(join(out, page), "utf8")));

  // What each studio needs to work without internet.
  const studioOf = JSON.parse(readFileSync(join(out, "studios.json"), "utf8"));
  rmSync(join(out, "studios.json"));
  const studios = Object.fromEntries(Object.keys(workers).map((studio) => [studio, []]));
  const shared = [];
  for (const path of list(out)) {
    if (path.startsWith("_not-found/")) continue;
    const slug = /^(?:ar\/)?(?:tools\/)?([a-z0-9-]+)\//.exec(path)?.[1];
    const engine = /^engine\/(.+)$/.exec(path)?.[1];
    if (engine) {
      for (const [studio, names] of Object.entries(workers)) if (names.some((name) => (name.endsWith("-") ? engine.startsWith(`${name}`) && /^pdf-\d/.test(engine) : engine.startsWith(`${name}.`)))) studios[studio].push(`/${path}`);
    } else if (slug && studioOf[slug]) studios[studioOf[slug]].push(`/${path}`);
    else shared.push(`/${path}`);
  }
  const part = (files) => ({ bytes: files.reduce((sum, file) => sum + statSync(join(out, file)).size, 0), files: files.map((file) => file.replace(/index\.html$/, "")) });
  const contents = { shared: part(shared), studios: Object.fromEntries(Object.entries(studios).map(([studio, files]) => [studio, part(files)])) };
  const hash = createHash("sha256");
  for (const path of list(out)) hash.update(path).update(readFileSync(join(out, path)));
  const version = hash.digest("hex").slice(0, 12);
  writeFileSync(join(out, "offline.json"), JSON.stringify({ version, ...contents }));
  const worker = readFileSync(fileURLToPath(new URL("../src/offline/sw.js", import.meta.url)), "utf8");
  writeFileSync(join(out, "sw.js"), worker.replace("__VERSION__", version));

  // Read by Cloudflare Pages. docs/hosting has the same rules for nginx.
  writeFileSync(join(out, "_headers"), headerRules.map(({ path, headers }) => `${path}\n${Object.entries(headers).map(([name, value]) => `  ${path !== "/*" && name === "Content-Security-Policy" ? `! ${name}\n  ` : ""}${name}: ${value}\n`).join("")}`).join("\n"));

  // Search engines need full addresses, which exist only once the website has a domain.
  if (!siteUrl) {
    writeFileSync(join(out, "robots.txt"), "User-agent: *\nDisallow: /\n");
    return;
  }
  const english = pages.filter((path) => path.endsWith("index.html") && !/^(ar|_not-found)\//.test(path)).map((path) => `/${path.replace(/index\.html$/, "")}`).filter((page) => !["/offline/", "/legal/"].includes(page)).sort();
  const full = (path) => new URL(path, siteUrl).href;
  const entry = (address, page) => `<url><loc>${full(address)}</loc><xhtml:link rel="alternate" hreflang="en" href="${full(page)}"/><xhtml:link rel="alternate" hreflang="ar" href="${full(`/ar${page}`)}"/></url>`;
  writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${english.flatMap((page) => [entry(page, page), entry(`/ar${page}`, page)]).join("\n")}\n</urlset>\n`);
  writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${full("/sitemap.xml")}\n`);
}
