// Builds the throwaway site and the worker bundle used by the browser trials.
import { execFileSync } from "node:child_process";
import { copyFileSync } from "node:fs";
import { build } from "esbuild";

await build({
  entryPoints: ["browser/libraries.worker.ts"],
  outfile: "site/public/libraries.worker.js",
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: "es2023",
  loader: { ".wasm": "empty" },
  define: { "import.meta.url": '"https://unused.invalid/"' },
});
copyFileSync("node_modules/@jsquash/webp/codec/enc/webp_enc_simd.wasm", "site/public/webp_enc.wasm");
// Started through Node.js itself, because Windows cannot run the `next` command file this way.
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build", "site"], { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
