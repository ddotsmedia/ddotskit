// Joins the design preview into one file that opens without a server.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const font = (path) => `url(data:font/woff2;base64,${readFileSync(new URL(`./node_modules/${path}`, import.meta.url)).toString("base64")}) format("woff2")`;
const arabic = (weight) =>
  `@font-face{font-family:"IBM Plex Sans Arabic";font-weight:${weight};src:${font(`@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-${weight}-normal.woff2`)};unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}`;
const fonts = `@font-face{font-family:"Anek Latin Variable";font-weight:100 800;font-stretch:75% 125%;src:${font("@fontsource-variable/anek-latin/files/anek-latin-latin-wdth-normal.woff2")}}${arabic(400)}${arabic(600)}`;

const tokens = read("../packages/ui/src/tokens.css").replaceAll(':root[data-theme="dark"]', '[data-theme="dark"]').replace(":root {", ':root, [data-theme="light"] {');
mkdirSync(new URL("./out", import.meta.url), { recursive: true });
writeFileSync(
  new URL("./out/index.html", import.meta.url),
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DdotsKit screen designs</title>
<meta name="claude:search" content="Screen designs for DdotsKit, a browser toolkit that processes files on the device. Switch between Home, Workspace and Results, English and Arabic, light and dark, each shown at desktop and phone size. A design preview, mockup and prototype.">
<style>${fonts}${tokens}${read("./src/screens.css")}${read("./src/viewer.css")}</style>
</head>
<body>
${read("./src/viewer.html")}
<script>${read("./src/copy.js")}${read("./src/screens.js")}${read("./src/viewer.js")}</script>
</body>
</html>
`,
);
