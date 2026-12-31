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
  "rename-files": [dot(10, 14, 5), dot(10, 32, 5), dot(10, 50, 5), line("M24 14h30"), line("M24 32h20"), line("M24 50h26")],
  "find-duplicate-files": [dot(22, 32, 13), ring(42, 32, 13)],
  "create-zip": [dot(20, 14, 5), dot(32, 8, 5), dot(44, 14, 5), line("M10 28v26h44V28"), dot(32, 42, 5)],
  "extract-zip": [line("M10 28v26h44V28"), dot(32, 42, 5), dot(20, 18, 5), dot(44, 18, 5), ring(32, 10, 5)],
  "merge-pdf": [sheet(6, 8, 20, 26), sheet(6, 38, 20, 18, true), line("M32 32h8"), sheet(44, 18, 16, 28, true)],
  "split-pdf": [sheet(6, 14, 22, 36, true), line("M34 32h6"), sheet(46, 6, 14, 14), sheet(46, 25, 14, 14), sheet(46, 44, 14, 14)],
  "rotate-pdf": [sheet(20, 22, 24, 32, true), line("M12 26a22 22 0 0 1 36-14"), line("M50 4v10H40")],
  "reorder-pdf": [sheet(6, 24, 14, 20), sheet(25, 24, 14, 20, true), sheet(44, 24, 14, 20), line("M12 16q20-14 38 0"), line("M50 8v9h-9")],
  "csv-to-excel": [dot(9, 16, 4), dot(9, 32, 4), dot(9, 48, 4), line("M20 32h8"), grid(36, 14)],
  "excel-to-csv": [grid(4, 14), line("M36 32h8"), dot(55, 16, 4), dot(55, 32, 4), dot(55, 48, 4)],
  "remove-duplicate-rows": [line("M8 14h48"), line("M8 26h48"), <path key="gone" d="M8 38h48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 8" />, line("M8 50h48")],
  "compare-tables": [sheet(6, 10, 20, 44), sheet(38, 10, 20, 44), dot(16, 22, 4), dot(48, 22, 4), dot(16, 42, 4), ring(48, 42, 4)],
  "format-json": [line("M22 8q-10 0-10 10v6q0 8-6 8 6 0 6 8v6q0 10 10 10"), line("M42 8q10 0 10 10v6q0 8 6 8-6 0-6 8v6q0 10-10 10"), dot(32, 22, 4), dot(32, 42, 4)],
  "validate-json": [line("M20 8q-10 0-10 10v6q0 8-6 8 6 0 6 8v6q0 10 10 10"), line("M28 34l9 9 19-24")],
  "compare-json": [line("M16 10q-8 0-8 8v6q0 8-5 8 5 0 5 8v6q0 8 8 8"), line("M48 10q8 0 8 8v6q0 8 5 8-5 0-5 8v6q0 8-8 8"), dot(26, 24, 4), ring(38, 24, 4), dot(26, 42, 4), dot(38, 42, 4)],
  "json-to-csv": [line("M16 10q-8 0-8 8v6q0 8-5 8 5 0 5 8v6q0 8 8 8"), line("M22 32h8"), grid(37, 14)],
  "image-palette": [sheet(6, 8, 52, 26), dot(14, 50, 7), dot(32, 50, 7), ring(50, 50, 6)],
  "contrast-checker": [ring(32, 32, 24), <path key="half" d="M32 8a24 24 0 0 1 0 48z" />, dot(20, 32, 4)],
  "favicon-generator": [line("M6 54V18q0-6 6-6h40q6 0 6 6v36z"), line("M6 26h52"), dot(32, 40, 7), dot(14, 19, 2)],
  "social-media-images": [sheet(6, 8, 20, 30), sheet(32, 8, 26, 14, true), sheet(32, 28, 26, 26), sheet(6, 44, 20, 10, true)],
};

export const ToolGlyph = ({ slug }: { slug: Slug }) => (
  <svg className="glyph" viewBox="0 0 64 64" width="44" height="44" fill="currentColor" aria-hidden="true">{drawings[slug]}</svg>
);
