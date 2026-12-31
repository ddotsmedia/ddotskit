import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { imageManifest, planEach, white } from "./shared.ts";

export const limitRange = { min: 5, max: 20_000 } as const;

const settingsSchema = z.strictObject({
  kilobytes: z.number().int().min(limitRange.min).max(limitRange.max),
  // PNG has no quality setting, so it cannot be steered towards a size.
  format: z.enum(["image/webp", "image/jpeg"]),
  mayShrink: z.boolean(),
});
export type CompressSettings = z.infer<typeof settingsSchema>;

export const compressTool = defineTool<CompressSettings>({
  ...imageManifest,
  id: "I04",
  slug: "compress-images",
  outputTypes: ["image/webp", "image/jpeg"],
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { kilobytes: 200, format: "image/webp", mayShrink: false },
  plan: (sources, { kilobytes, format, mayShrink }) =>
    planEach(sources, ({ width, height }) => ({ width, height, format, quality: 95, background: white, limit: { maxBytes: kilobytes * 1000, mayShrink } })),
});
