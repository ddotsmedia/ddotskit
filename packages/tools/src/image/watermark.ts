import { markPlaces } from "@ddotskit/codecs/mark";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { colour, imageManifest, planEach, quality, white } from "./shared.ts";

export { drawMark, markPlaces, type MarkPlace } from "@ddotskit/codecs/mark";

export const markSizes = { min: 1, max: 30 } as const;
const settingsSchema = z.strictObject({
  text: z.string().max(120).refine((text) => text.trim() !== "", "Enter some text"),
  place: z.enum(markPlaces),
  size: z.number().int().min(markSizes.min).max(markSizes.max),
  opacity: z.number().int().min(5).max(100),
  colour,
  quality,
});
export type WatermarkSettings = z.infer<typeof settingsSchema>;

export const watermarkTool = defineTool<WatermarkSettings>({
  ...imageManifest,
  id: "I06",
  slug: "watermark-images",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { text: "© 2026", place: "se", size: 5, opacity: 70, colour: white, quality: 92 },
  plan: (sources, { quality, ...mark }) => planEach(sources, ({ type, width, height }) => ({ width, height, mark, format: type, quality, background: white })),
});
