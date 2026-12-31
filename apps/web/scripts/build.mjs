// Bundles the workers on their own, so they can be served with their own security policy, then runs Next.js.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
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

const inputs = new Set();
/** Each worker is one file, because its policy does not let it load a second one. */
async function bundleWorker(name, entry) {
  const { outputFiles, metafile } = await build({
    entryPoints: [require.resolve(entry)],
    bundle: true,
    write: false,
    minify: true,
    metafile: true,
    format: "iife",
    platform: "browser",
    target: "es2023",
    loader: { ".wasm": "empty" },
    // The page hands over compiled code, so the worker never needs an address of its own.
    define: { "import.meta.url": '"https://unused.invalid/"' },
  });
  for (const path of Object.keys(metafile.inputs)) inputs.add(path);
  return publish(name, "worker.js", outputFiles[0].contents);
}
const [files, pdf, tables, data, pdfView] = await Promise.all([
  bundleWorker("files", "@ddotskit/tools/worker"),
  bundleWorker("pdf", "@ddotskit/tools/pdf-worker"),
  bundleWorker("tables", "@ddotskit/tools/tables-worker"),
  bundleWorker("data", "@ddotskit/tools/data-worker"),
  bundleWorker("pdf-view", "pdfjs-dist/legacy/build/pdf.worker.min.mjs"),
]);
// Decoders, character maps and fonts for unusual PDF files. The page loads one only when a preview needs it.
const pdfjs = join(root, "node_modules/pdfjs-dist");
const pdfParts = `pdf-${JSON.parse(readFileSync(join(pdfjs, "package.json"), "utf8")).version}`;
for (const part of ["cmaps", "standard_fonts", "wasm"]) cpSync(join(pdfjs, part), join(generated, pdfParts, part), { recursive: true, filter: (path) => !/quickjs|nowasm/.test(path) });
const encoder = readFileSync(join(dirname(require.resolve("@jsquash/webp/encode.js")), "codec/enc/webp_enc_simd.wasm"));

// Licences require their notices to travel with the code and fonts.
const shipped = new Map(["next", "react", "react-dom", "zod", "idb", "fflate", "@jsquash/webp", "pdfjs-dist", "@fontsource-variable/anek-latin", "@fontsource/ibm-plex-sans-arabic"].map((name) => [name, join(root, "node_modules", name)]));
for (const path of inputs) {
  const [, folder, name] = /^(.*node_modules\/((?:@[^/]+\/)?[^/]+))\//.exec(path) ?? [];
  if (name && !shipped.has(name)) shipped.set(name, resolve(folder));
}
const notices = [...shipped].map(([name, folder]) => {
  const { version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  const file = readdirSync(folder).find((candidate) => /^licen[cs]e(\.(md|txt))?$/i.test(candidate));
  // Some packages leave the file out. Then a copy from their repository is kept here.
  const own = join(root, "licences", `${name.replace("/", "__")}.txt`);
  if (!file && !existsSync(own)) throw new Error(`${name} has no licence file to include`);
  return `${name} ${version} (${license})\n\n${readFileSync(file ? join(folder, file) : own, "utf8").trim()}\n`;
});
writeFileSync(join(root, "public/licenses.txt"), notices.join(`\n${"-".repeat(72)}\n\n`));

const [mode = "build"] = process.argv.slice(2);
execFileSync("next", [mode], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_FILE_WORKER: files,
    NEXT_PUBLIC_PDF_WORKER: pdf,
    NEXT_PUBLIC_TABLE_WORKER: tables,
    NEXT_PUBLIC_DATA_WORKER: data,
    NEXT_PUBLIC_PDF_VIEW_WORKER: pdfView,
    NEXT_PUBLIC_PDF_PARTS: `/engine/${pdfParts}/`,
    NEXT_PUBLIC_WEBP_ENCODER: publish("webp-encoder", "wasm", encoder),
  },
});

// Search engines need full addresses, which exist only once the website has a domain.
if (mode === "build" && process.env.SITE_URL) {
  const pages = readdirSync(join(root, "out"), { recursive: true }).filter((path) => /(^|\/)index\.html$/.test(path));
  const addresses = pages.map((path) => new URL(path.replace(/index\.html$/, ""), process.env.SITE_URL).href).sort();
  writeFileSync(join(root, "out/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${addresses.map((address) => `<url><loc>${address}</loc></url>`).join("\n")}\n</urlset>\n`);
}
