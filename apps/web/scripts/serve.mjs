// Serves an exported site with the headers proposed for production: node serve.mjs <folder> <port> [<file of the admin panel>]
import { createReadStream, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { constants, createBrotliCompress } from "node:zlib";
import { headersFor, isProtected, pagePolicy, workerPolicy } from "./policy.mjs";

const [folder = "out", port = "4180", settings] = process.argv.slice(2);
const root = resolve(folder);
const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".wasm": "application/wasm", ".css": "text/css", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".zip": "application/zip", ".csv": "text/csv", ".xml": "application/xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".pdf": "application/pdf", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };

/** Counts everything that reaches /leak, so a trial can prove that nothing did. */
let leaks = 0;

const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  if (pathname === "/leaks") {
    response.writeHead(200, { "content-type": "application/json" }).end(String(leaks));
    return;
  }
  if (pathname === "/leak") {
    leaks++;
    const events = request.headers.accept === "text/event-stream";
    response.writeHead(200, { "content-type": events ? "text/event-stream" : "text/javascript" }).end();
    return;
  }
  let path = join(root, normalize(decodeURIComponent(pathname)));
  if (pathname === "/site.json" && settings && isFile(settings)) path = resolve(settings);
  if (path.endsWith(sep)) path += "index.html";
  let status = 200;
  if ((!path.startsWith(root + sep) && pathname !== "/site.json") || !isFile(path)) {
    path = join(root, "404.html");
    status = 404;
    if (!isFile(path)) {
      response.writeHead(404).end();
      return;
    }
  }
  const headers = { "Content-Type": types[extname(path)] ?? "application/octet-stream", ...headersFor(pathname) };
  // The library trials serve pages that were not protected while they were built.
  if (path.endsWith(".html")) {
    const html = readFileSync(path, "utf8");
    if (!isProtected(html)) headers["Content-Security-Policy"] += `; ${pagePolicy(html)}`;
  } else if (path.endsWith(".worker.js")) headers["Content-Security-Policy"] = workerPolicy;
  const compress = ![".woff2", ".jpg", ".png", ".zip", ".pdf", ".xlsx"].includes(extname(path)) && /\bbr\b/.test(request.headers["accept-encoding"] ?? "");
  if (compress) headers["Content-Encoding"] = "br";
  response.writeHead(status, headers);
  const file = createReadStream(path);
  (compress ? file.pipe(createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })) : file).pipe(response);
});
server.on("upgrade", (_, socket) => {
  leaks++;
  socket.destroy();
});
server.listen(Number(port));
