/* global console */
// Writes every visible text side by side for a native reviewer: node scripts/texts.mjs arabic-review.csv
import { writeFileSync } from "node:fs";
import { ar } from "../src/i18n/ar.ts";
import { en } from "../src/i18n/en.ts";

const flat = (value, path = []) => (typeof value === "string" ? [[path.join("."), value]] : Object.entries(value).flatMap(([key, inner]) => flat(inner, [...path, key])));
const arabic = new Map(flat(ar));
const english = new Map(flat(en));
const quote = (text) => `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
const rows = [["Place", "English", "Arabic", "Correction", "Comment"]];
// Arabic has more plural forms than English, so its own list leads.
for (const [place, text] of arabic) rows.push([place, english.get(place) ?? english.get(place.replace(/\.(zero|one|two|few|many)$/, ".other")) ?? "", text.replace(/[\u2066-\u2069]/g, ""), "", ""]);
const [target = "arabic-review.csv"] = process.argv.slice(2);
writeFileSync(target, `\ufeff${rows.map((row) => row.map(quote).join(",")).join("\r\n")}\r\n`);
console.log(`${rows.length - 1} texts`);
