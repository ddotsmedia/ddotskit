// The security rules of the website. Used by the build, the preview server and the check of a real host.
import { createHash } from "node:crypto";

/** Next.js places inline scripts in exported pages, so each one is allowed by its fingerprint. */
export function pagePolicy(html) {
  const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`);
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
  ].join("; ");
}

const mark = '<meta http-equiv="Content-Security-Policy"';
/** Puts the rules into the page itself, before any script, so they hold on every host. */
export function protect(html) {
  const start = html.indexOf("<head>") + "<head>".length;
  if (start < "<head>".length || html.includes(mark)) throw new Error("This page cannot be protected");
  return `${html.slice(0, start)}${mark} content="${pagePolicy(html)}"/>${html.slice(start)}`;
}
export const isProtected = (html) => html.includes(mark);

/** A page cannot forbid being framed by itself. That takes a header. */
const framing = "frame-ancestors 'none'";
/** Workers that handle files get a policy of their own: no network at all. */
export const workerPolicy = "default-src 'none'; script-src 'wasm-unsafe-eval'; connect-src 'none'";
/** Keeps the website for use without internet. It sees requests for DdotsKit's own files only, never a person's file. */
const offlinePolicy = "default-src 'none'; connect-src 'self'";

const forever = "public, max-age=31536000, immutable";
/** Every host has to send these headers. Later rules win where two name the same header. */
export const headerRules = [
  {
    path: "/*",
    headers: {
      "Content-Security-Policy": framing,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Cross-Origin-Opener-Policy": "same-origin",
    },
  },
  { path: "/engine/*", headers: { "Content-Security-Policy": workerPolicy, "Cache-Control": forever } },
  { path: "/_next/static/*", headers: { "Cache-Control": forever } },
  { path: "/sw.js", headers: { "Content-Security-Policy": offlinePolicy, "Cache-Control": "no-cache" } },
  // The owner can change it at any moment.
  { path: "/site.json", headers: { "Cache-Control": "no-cache" } },
];
export const headersFor = (pathname) => Object.assign({}, ...headerRules.filter(({ path }) => (path.endsWith("*") ? pathname.startsWith(path.slice(0, -1)) : pathname === path)).map(({ headers }) => headers));
