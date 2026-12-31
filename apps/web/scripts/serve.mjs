// Serves an exported site with the headers proposed for production: node serve.mjs <folder> <port>
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { constants, createBrotliCompress } from "node:zlib";

const [folder = "out", port = "4180"] = process.argv.slice(2);
const root = resolve(folder);
const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".wasm": "application/wasm", ".css": "text/css", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".zip": "application/zip", ".csv": "text/csv", ".xml": "application/xml", ".pdf": "application/pdf", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };

/** Next.js places inline scripts in exported pages, so each one is allowed by its fingerprint. */
function pagePolicy(html) {
  const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    ([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`,
  );
  return [
    "default-src 'none'",
    `script-src 'self' 'wasm-unsafe-eval' ${[...new Set(hashes)].join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}
// Workers that handle files get their own policy: no network at all.
const workerPolicy = "default-src 'none'; script-src 'wasm-unsafe-eval'; connect-src 'none'";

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
  if (path.endsWith(sep)) path += "index.html";
  let status = 200;
  if (!path.startsWith(root + sep) || !isFile(path)) {
    path = join(root, "404.html");
    status = 404;
    if (!isFile(path)) {
      response.writeHead(404).end();
      return;
    }
  }
  const headers = {
    "content-type": types[extname(path)] ?? "application/octet-stream",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "permissions-policy": "camera=(), microphone=(), geolocation=()",
    "cross-origin-opener-policy": "same-origin",
  };
  if (path.endsWith(".html")) {
    const html = readFileSync(path, "utf8");
    headers["content-security-policy"] = pagePolicy(html);
  }
  if (path.endsWith(".worker.js")) headers["content-security-policy"] = workerPolicy;
  if (/^\/(engine|_next\/static)\//.test(pathname)) headers["cache-control"] = "public, max-age=31536000, immutable";
  const compress = ![".woff2", ".jpg", ".png", ".zip", ".pdf", ".xlsx"].includes(extname(path)) && /\bbr\b/.test(request.headers["accept-encoding"] ?? "");
  if (compress) headers["content-encoding"] = "br";
  response.writeHead(status, headers);
  const file = createReadStream(path);
  (compress ? file.pipe(createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })) : file).pipe(response);
});
server.on("upgrade", (_, socket) => {
  leaks++;
  socket.destroy();
});
server.listen(Number(port));
