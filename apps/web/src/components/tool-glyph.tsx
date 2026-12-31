import type { ReactNode } from "react";
import type { Slug } from "./tool-cards.ts";

const dot = (x: number, y: number, r: number) => <circle key={`${x}-${y}-${r}`} cx={x} cy={y} r={r} />;
const ring = (x: number, y: number, r: number) => <circle key={`ring-${x}-${y}`} cx={x} cy={y} r={r} fill="none" stroke="currentColor" strokeWidth="3" />;
const line = (d: string) => <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />;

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
};

export const ToolGlyph = ({ slug }: { slug: Slug }) => (
  <svg className="glyph" viewBox="0 0 64 64" width="44" height="44" fill="currentColor" aria-hidden="true">{drawings[slug]}</svg>
);
