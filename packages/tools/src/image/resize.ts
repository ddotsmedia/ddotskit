import type { ImageInfo } from "@ddotskit/codecs/probe";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { imageManifest, planEach, quality, size, white } from "./shared.ts";

const settingsSchema = z
  .strictObject({
    by: z.enum(["pixels", "percent"]),
    width: size.nullable(),
    height: size.nullable(),
    percent: z.number().int().min(1).max(400),
    /** Fits the picture inside the size. Otherwise it is stretched to match exactly. */
    keepRatio: z.boolean(),
    enlarge: z.boolean(),
    quality,
  })
  .refine(({ by, width, height, keepRatio }) => by === "percent" || (keepRatio ? width !== null || height !== null : width !== null && height !== null));

export type ResizeSettings = z.infer<typeof settingsSchema>;

export function resizedTo({ width, height }: Pick<ImageInfo, "width" | "height">, settings: ResizeSettings): { width: number; height: number } {
  if (settings.by === "pixels" && !settings.keepRatio) {
    const limit = (wanted: number, own: number) => (settings.enlarge ? wanted : Math.min(wanted, own));
    return { width: limit(settings.width!, width), height: limit(settings.height!, height) };
  }
  const wanted = settings.by === "percent" ? settings.percent / 100 : Math.min((settings.width ?? Infinity) / width, (settings.height ?? Infinity) / height);
  const scale = settings.enlarge ? wanted : Math.min(1, wanted);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export const resizeTool = defineTool<ResizeSettings>({
  ...imageManifest,
  id: "I01",
  slug: "resize-images",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { by: "pixels", width: 1200, height: null, percent: 50, keepRatio: true, enlarge: false, quality: 85 },
  plan: (sources, settings) => planEach(sources, (image) => ({ ...resizedTo(image, settings), format: image.type, quality: settings.quality, background: white })),
});
