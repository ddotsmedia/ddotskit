import { baseName, extensionOf, safePath, uniqueFileNames } from "@ddotskit/engine";
import type { ImageInfo, ImageType } from "@ddotskit/codecs/probe";
import { z } from "zod";
import { withTask, type Plan, type ReadySource, type Task } from "../runtime/workflow.ts";

export const imageTypes = ["image/webp", "image/jpeg", "image/png"] as const satisfies ImageType[];
export const extensions: Record<ImageType, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

/** Provisional limits, to be tuned with memory measurements on real phones. */
export const imageLimits = { maxFiles: 200, maxBytesPerFile: 60_000_000, maxPixelsPerFile: 60_000_000 };
export const sizeRange = { min: 1, max: 8192 } as const;

export const quality = z.number().int().min(1).max(100);
export const colour = z.string().regex(/^#[0-9a-f]{6}$/i);
export const size = z.number().int().min(sizeRange.min).max(sizeRange.max);
export const white = "#ffffff";

export const imageManifest = {
  version: 1,
  studio: "image" as const,
  acceptedTypes: [...imageTypes] as string[],
  outputTypes: [...imageTypes] as string[],
  mode: "on-device" as const,
  limits: imageLimits,
  inspection: "image" as const,
};

/** Keeps the folder and changes the extension only when the format changes. */
export function imagePath(path: string, from: string, to: ImageType): string {
  const safe = safePath(path) ?? baseName(path);
  const extension = extensionOf(safe);
  const matches = from === to && extension !== "";
  return matches ? safe : `${safe.slice(0, safe.length - extension.length)}.${extensions[to]}`;
}

type ImageTask = Extract<Task, { kind: "image" }>;

/** Plans one output for each picture. `describe` may refuse a picture by returning a reason. */
export function planEach(sources: readonly ReadySource[], describe: (image: ImageInfo, source: ReadySource) => Omit<ImageTask, "kind"> | "too-small"): Plan {
  const problems: NonNullable<Plan["problems"]> = [];
  const drafts = sources.flatMap((source) => {
    const task = describe(source.image!, source);
    if (task === "too-small") {
      problems.push({ sourceId: source.id, reason: task });
      return [];
    }
    return [{ source, task: { kind: "image" as const, ...task }, path: imagePath(source.path, source.type, task.format) }];
  });
  const names = uniqueFileNames(drafts.map(({ path }) => path));
  return {
    outputs: drafts.map(({ source, task }, at) => withTask({ sourceId: source.id, name: names[at]!, type: task.format, width: task.width, height: task.height }, task)),
    problems,
  };
}
