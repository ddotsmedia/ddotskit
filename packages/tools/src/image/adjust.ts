import type { Adjustment } from "@ddotskit/codecs/adjust";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { imageManifest, planEach, quality, white } from "./shared.ts";

export { adjustPixels, type Adjustment } from "@ddotskit/codecs/adjust";

export const adjustRange = { min: -100, max: 100 } as const;
const amount = z.number().int().min(adjustRange.min).max(adjustRange.max);
const settingsSchema = z.strictObject({ brightness: amount, contrast: amount, saturation: amount, warmth: amount, quality });
export type AdjustSettings = z.infer<typeof settingsSchema>;

export const plainAdjustment: Adjustment = { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };

export const adjustTool = defineTool<AdjustSettings>({
  ...imageManifest,
  id: "I08",
  slug: "adjust-images",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { brightness: 10, contrast: 10, saturation: 10, warmth: 0, quality: 92 },
  plan(sources, { quality: wanted, ...adjusted }) {
    // Without a change the result would only be a worse copy.
    if (Object.values(adjusted).every((value) => value === 0)) return { outputs: [] };
    return planEach(sources, ({ type, width, height }) => ({ width, height, adjusted, format: type, quality: wanted, background: white }));
  },
});
