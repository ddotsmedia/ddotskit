import type { ReactNode } from "react";
import type { Slug } from "./tool-cards.ts";

const dot = (x: number, y: number, r: number) => <circle key={`${x}-${y}-${r}`} cx={x} cy={y} r={r} />;
const ring = (x: number, y: number, r: number) => <circle key={`ring-${x}-${y}`} cx={x} cy={y} r={r} fill="none" stroke="currentColor" strokeWidth="3" />;
const line = (d: string) => <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />;

const sheet = (x: number, y: number, width: number, height: number, full = false) => <rect key={`sheet-${x}-${y}`} x={x} y={y} width={width} height={height} rx="3" fill={full ? "currentColor" : "none"} stroke="currentColor" strokeWidth="3" />;
const grid = (x: number, y: number) => line(`M${x} ${y}h24v36h-24zM${x} ${y + 12}h24M${x} ${y + 24}h24M${x + 12} ${y}v36`);

/** Every dot is a file, so each tool is drawn as what it does to dots. */
const drawings: Record<Slug, ReactNode> = {
  "website-image-pack": [dot(10, 32, 7), dot(38, 12, 3), dot(38, 30, 5), dot(38, 51, 8)],
  "resize-images": [dot(11, 40, 5), dot(27, 36, 9), dot(50, 30, 13)],
  "crop-images": [dot(32, 32, 12), line("M8 20V8h12"), line("M56 44v12H44")],
  "convert-images": [dot(16, 32, 11), <rect key="square" x="38" y="22" width="20" height="20" rx="3" />],
  "compress-images": [ring(24, 32, 18), dot(24, 32, 7), line("M50 20v24"), line("M58 20v24")],
  "rotate-images": [dot(32, 34, 11), line("M10 34a22 22 0 0 1 38-15"), line("M50 6v14H36"), line("M14 50a24 24 0 0 0 34 1")],
  "watermark-images": [ring(32, 32, 24), line("M20 40l6-16 6 12 6-12 6 16")],
  "photo-details": [sheet(6, 12, 34, 40), dot(18, 26, 5), line("M12 44l10-10 12 10"), line("M50 18v14M50 42v.1")],
  "adjust-images": [line("M8 16h48"), line("M8 32h48"), line("M8 48h48"), dot(42, 16, 6), dot(20, 32, 6), dot(34, 48, 6)],
  "rename-files": [dot(10, 14, 5), dot(10, 32, 5), dot(10, 50, 5), line("M24 14h30"), line("M24 32h20"), line("M24 50h26")],
  "find-duplicate-files": [dot(22, 32, 13), ring(42, 32, 13)],
  "create-zip": [dot(20, 14, 5), dot(32, 8, 5), dot(44, 14, 5), line("M10 28v26h44V28"), dot(32, 42, 5)],
  "extract-zip": [line("M10 28v26h44V28"), dot(32, 42, 5), dot(20, 18, 5), dot(44, 18, 5), ring(32, 10, 5)],
  "file-checksums": [dot(16, 20, 9), line("M34 14h22"), line("M34 26h14"), line("M10 48l7 7 13-16"), line("M40 48h16")],
  "split-file": [dot(18, 32, 14), line("M38 12v40"), dot(50, 16, 5), dot(50, 32, 5), dot(50, 48, 5)],
  "join-files": [dot(10, 16, 5), dot(10, 32, 5), dot(10, 48, 5), line("M22 32h8"), dot(47, 32, 13)],
  "merge-pdf": [sheet(6, 8, 20, 26), sheet(6, 38, 20, 18, true), line("M32 32h8"), sheet(44, 18, 16, 28, true)],
  "split-pdf": [sheet(6, 14, 22, 36, true), line("M34 32h6"), sheet(46, 6, 14, 14), sheet(46, 25, 14, 14), sheet(46, 44, 14, 14)],
  "rotate-pdf": [sheet(20, 22, 24, 32, true), line("M12 26a22 22 0 0 1 36-14"), line("M50 4v10H40")],
  "reorder-pdf": [sheet(6, 24, 14, 20), sheet(25, 24, 14, 20, true), sheet(44, 24, 14, 20), line("M12 16q20-14 38 0"), line("M50 8v9h-9")],
  "images-to-pdf": [dot(11, 16, 6), dot(11, 32, 6), dot(11, 48, 6), line("M24 32h7"), sheet(38, 12, 22, 40, true)],
  "number-pdf-pages": [sheet(14, 6, 36, 52), dot(24, 48, 2.5), dot(32, 48, 2.5), dot(40, 48, 2.5), line("M28 20l5-4v16")],
  "protect-pdf": [sheet(8, 6, 30, 42), <rect key="lock" x="32" y="36" width="24" height="20" rx="4" />, line("M37 36v-6a7 7 0 0 1 14 0v6")],
  "remove-pdf-password": [sheet(8, 6, 30, 42), <rect key="lock" x="32" y="36" width="24" height="20" rx="4" />, line("M37 36v-10a7 7 0 0 1 13-3")],
  "csv-to-excel": [dot(9, 16, 4), dot(9, 32, 4), dot(9, 48, 4), line("M20 32h8"), grid(36, 14)],
  "excel-to-csv": [grid(4, 14), line("M36 32h8"), dot(55, 16, 4), dot(55, 32, 4), dot(55, 48, 4)],
  "remove-duplicate-rows": [line("M8 14h48"), line("M8 26h48"), <path key="gone" d="M8 38h48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 8" />, line("M8 50h48")],
  "compare-tables": [sheet(6, 10, 20, 44), sheet(38, 10, 20, 44), dot(16, 22, 4), dot(48, 22, 4), dot(16, 42, 4), ring(48, 42, 4)],
  "join-tables": [line("M6 8h22v20H6zM6 18h22"), line("M6 36h22v20H6zM6 46h22"), line("M34 32h6"), <rect key="joined" x="46" y="10" width="13" height="44" rx="3" />],
  "split-table": [<rect key="whole" x="5" y="10" width="13" height="44" rx="3" />, line("M24 32h6"), line("M36 6h22v14H36z"), line("M36 25h22v14H36z"), line("M36 44h22v14H36z")],
  "choose-columns": [sheet(6, 12, 13, 40, true), sheet(25, 12, 13, 40), sheet(44, 12, 13, 40, true)],
  "clean-table": [sheet(8, 16, 34, 36), line("M8 28h34M20 16v36"), dot(52, 14, 6), dot(56, 30, 3.5), dot(47, 27, 2.5)],
  "summary-table": [line("M8 10h26M8 20h26M8 30h26M8 40h26M8 50h26"), <rect key="sum" x="42" y="16" width="16" height="12" rx="3" />, <rect key="total" x="42" y="36" width="16" height="12" rx="3" />],
  "format-json": [line("M22 8q-10 0-10 10v6q0 8-6 8 6 0 6 8v6q0 10 10 10"), line("M42 8q10 0 10 10v6q0 8 6 8-6 0-6 8v6q0 10-10 10"), dot(32, 22, 4), dot(32, 42, 4)],
  "validate-json": [line("M20 8q-10 0-10 10v6q0 8-6 8 6 0 6 8v6q0 10 10 10"), line("M28 34l9 9 19-24")],
  "compare-json": [line("M16 10q-8 0-8 8v6q0 8-5 8 5 0 5 8v6q0 8 8 8"), line("M48 10q8 0 8 8v6q0 8 5 8-5 0-5 8v6q0 8-8 8"), dot(26, 24, 4), ring(38, 24, 4), dot(26, 42, 4), dot(38, 42, 4)],
  "json-to-csv": [line("M16 10q-8 0-8 8v6q0 8-5 8 5 0 5 8v6q0 8 8 8"), line("M22 32h8"), grid(37, 14)],
  "encode-text": [line("M8 16h16M16 16v22"), line("M32 27h12M39 21l6 6-6 6"), dot(12, 52, 4), ring(26, 52, 4), dot(40, 52, 4), dot(54, 52, 4)],
  "compare-text": [line("M6 14h20M6 26h14M6 38h20M6 50h16"), line("M38 14h20M38 38h20M38 50h16"), dot(43, 26, 5), dot(56, 26, 3)],
  "decode-token": [dot(14, 20, 8), line("M4 40h20"), ring(34, 20, 6.5), line("M30 40h8"), dot(52, 20, 8), line("M44 40h16M4 52h12"), dot(24, 32, 2), dot(44, 32, 2)],
  "hash-text": [line("M24 10l-6 44"), line("M46 10l-6 44"), line("M10 24h46"), line("M8 42h46")],
  "image-palette": [sheet(6, 8, 52, 26), dot(14, 50, 7), dot(32, 50, 7), ring(50, 50, 6)],
  "contrast-checker": [ring(32, 32, 24), <path key="half" d="M32 8a24 24 0 0 1 0 48z" />, dot(20, 32, 4)],
  "favicon-generator": [line("M6 54V18q0-6 6-6h40q6 0 6 6v36z"), line("M6 26h52"), dot(32, 40, 7), dot(14, 19, 2)],
  "qr-code": [sheet(7, 7, 18, 18), sheet(39, 7, 18, 18), sheet(7, 39, 18, 18), dot(16, 16, 4), dot(48, 16, 4), dot(16, 48, 4), dot(40, 40, 4), dot(54, 42, 4), dot(46, 54, 4)],
  "colour-scale": [ring(10, 32, 5), ring(21, 32, 6), dot(34, 32, 7), dot(50, 32, 9), line("M8 50h48")],
  "css-gradient": [dot(10, 32, 3), dot(20, 32, 5), dot(34, 32, 7), dot(52, 32, 9)],
  "social-media-images": [sheet(6, 8, 20, 30), sheet(32, 8, 26, 14, true), sheet(32, 28, 26, 26), sheet(6, 44, 20, 10, true)],
};

export const ToolGlyph = ({ slug }: { slug: Slug }) => (
  <svg className="glyph" viewBox="0 0 64 64" width="44" height="44" fill="currentColor" aria-hidden="true">{drawings[slug]}</svg>
);
