import type { DotRow, DotStatus } from "./dot-matrix.tsx";

/** Demonstration A: 20 photographs, where each width skips the photographs that are too small for it. */
export function websitePack(statusOf: (photo: number) => DotStatus): DotRow[] {
  return ([[480, 20], [960, 16], [1600, 10]] as const).map(([width, photos]) => ({
    id: String(width),
    label: `${width} px wide`,
    dots: Array.from({ length: photos }, (_, photo) => ({
      id: `${photo}-${width}`,
      label: `Photo ${photo + 1}, ${width} px`,
      status: statusOf(photo),
    })),
  }));
}
