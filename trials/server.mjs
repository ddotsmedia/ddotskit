// Serves the exported site with the headers proposed for production.
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./site/out", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".wasm": "application/wasm", ".css": "text/css" };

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
  const path = join(root, normalize(pathname === "/" ? "/index.html" : pathname));
  if (!path.startsWith(root) || !existsSync(path) || !extname(path)) {
    response.writeHead(404).end();
    return;
  }
  const headers = { "content-type": types[extname(path)] ?? "application/octet-stream", "x-content-type-options": "nosniff" };
  if (path.endsWith(".html")) {
    const html = readFileSync(path, "utf8");
    response.writeHead(200, { ...headers, "content-security-policy": pagePolicy(html) }).end(html);
    return;
  }
  if (path.endsWith(".worker.js")) headers["content-security-policy"] = workerPolicy;
  response.writeHead(200, headers);
  createReadStream(path).pipe(response);
});
server.on("upgrade", (_, socket) => {
  leaks++;
  socket.destroy();
});
server.listen(4173);
