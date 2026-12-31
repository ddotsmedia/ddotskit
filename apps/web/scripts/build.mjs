// Bundles the file worker on its own, so it can be served with its own security policy, then runs Next.js.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const generated = join(root, "public/engine");
const require = createRequire(import.meta.url);

/** The name changes with the content, so browsers can keep a copy for good. */
function publish(name, extension, content) {
  const file = `${name}.${createHash("sha256").update(content).digest("hex").slice(0, 12)}.${extension}`;
  writeFileSync(join(generated, file), content);
  return `/engine/${file}`;
}

rmSync(generated, { recursive: true, force: true });
mkdirSync(generated, { recursive: true });

const bundle = await build({
  entryPoints: [require.resolve("@ddotskit/tools/worker")],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  platform: "browser",
  target: "es2023",
  loader: { ".wasm": "empty" },
  // The page hands over compiled code, so the worker never needs an address of its own.
  define: { "import.meta.url": '"https://unused.invalid/"' },
});
const encoder = readFileSync(join(dirname(require.resolve("@jsquash/webp/encode.js")), "codec/enc/webp_enc_simd.wasm"));

// Licences require their notices to travel with the code and fonts.
const shipped = ["next", "react", "react-dom", "zod", "idb", "fflate", "@jsquash/webp", "@fontsource-variable/anek-latin", "@fontsource/ibm-plex-sans-arabic"];
const notices = shipped.map((name) => {
  const folder = join(root, "node_modules", name);
  const { version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  const file = ["LICENSE", "LICENSE.md", "license.md", "LICENSE.txt"].find((candidate) => {
    try {
      return readFileSync(join(folder, candidate));
    } catch {
      return false;
    }
  });
  if (!file) throw new Error(`${name} has no licence file to include`);
  return `${name} ${version} (${license})\n\n${readFileSync(join(folder, file), "utf8").trim()}\n`;
});
writeFileSync(join(root, "public/licenses.txt"), notices.join(`\n${"-".repeat(72)}\n\n`));

const [mode = "build"] = process.argv.slice(2);
execFileSync("next", [mode], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_FILE_WORKER: publish("files", "worker.js", bundle.outputFiles[0].contents),
    NEXT_PUBLIC_WEBP_ENCODER: publish("webp-encoder", "wasm", encoder),
  },
});

// Search engines need full addresses, which exist only once the website has a domain.
if (mode === "build" && process.env.SITE_URL) {
  const pages = readdirSync(join(root, "out"), { recursive: true }).filter((path) => /(^|\/)index\.html$/.test(path));
  const addresses = pages.map((path) => new URL(path.replace(/index\.html$/, ""), process.env.SITE_URL).href).sort();
  writeFileSync(join(root, "out/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${addresses.map((address) => `<url><loc>${address}</loc></url>`).join("\n")}\n</urlset>\n`);
}
