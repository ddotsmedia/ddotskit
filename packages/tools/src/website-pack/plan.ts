import { applyPattern, baseName, uniqueNames } from "@ddotskit/engine";
import type { ImageInfo } from "@ddotskit/codecs/probe";
import { extensions, type OutputType, type PackSettings } from "./settings.ts";

/** Provisional limits, to be tuned with memory measurements on real phones. */
export const packLimits = { maxFiles: 200, maxBytesPerFile: 60_000_000, maxPixelsPerFile: 60_000_000 } as const;

export interface PlannedSource {
  id: string;
  fileName: string;
  info: ImageInfo;
}

export interface PlannedOutput {
  id: string;
  sourceId: string;
  name: string;
  type: OutputType;
  width: number;
  height: number;
}

export interface PackPlan {
  outputs: PlannedOutput[];
  /** Sources too small for every chosen width. */
  tooSmall: string[];
}

export function planPack(sources: readonly PlannedSource[], settings: PackSettings): PackPlan {
  const bases = uniqueNames(sources.map((source) => baseName(source.fileName)));
  const widths = [...settings.widths].sort((a, b) => a - b);
  const extension = extensions[settings.format];
  const drafts = sources.flatMap(({ id, info }, index) =>
    widths
      .filter((width) => settings.enlarge || width <= info.width)
      .map((width) => {
        const height = Math.max(1, Math.round((info.height * width) / info.width));
        return {
          id: outputId(id, width, settings),
          sourceId: id,
          type: settings.format,
          width,
          height,
          stem: applyPattern(settings.pattern, { base: bases[index]!, width, height, format: extension, index: index + 1 }),
        };
      }),
  );
  const stems = uniqueNames(drafts.map((draft) => draft.stem));
  const withOutputs = new Set(drafts.map((draft) => draft.sourceId));
  return {
    outputs: drafts.map(({ id, sourceId, type, width, height }, index) => ({ id, sourceId, type, width, height, name: `${stems[index]!}.${extension}` })),
    tooSmall: sources.filter((source) => !withOutputs.has(source.id)).map((source) => source.id),
  };
}

/** Names what was made, so a finished output is reused until a setting that affects it changes. */
export function outputId(sourceId: string, width: number, { format, quality }: PackSettings): string {
  return [sourceId, width, extensions[format], ...(format === "image/png" ? [] : [quality])].join(":");
}

const bytesPerPixel = 4;

export interface MemoryPlan {
  workers: number;
  /** An estimate of decoded pixels held at once. */
  peakBytes: number;
}

export function planMemory(pixelCounts: readonly number[], device: { cores: number; memoryGb?: number | undefined; phone: boolean }): MemoryPlan {
  const largest = Math.max(0, ...pixelCounts);
  // The decoded picture, its half-size step, and the output while it is encoded and reopened.
  const perWorker = largest * bytesPerPixel * 1.75;
  const constrained = device.phone || (device.memoryGb !== undefined && device.memoryGb <= 4);
  const budget = 700_000_000;
  const byMemory = Math.floor(budget / Math.max(1, perWorker));
  const workers = constrained ? 1 : Math.max(1, Math.min(3, device.cores - 1, byMemory, Math.max(1, pixelCounts.length)));
  return { workers, peakBytes: Math.round(workers * perWorker) };
}
