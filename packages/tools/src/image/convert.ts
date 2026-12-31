import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { colour, imageManifest, imageTypes, planEach, quality, white } from "./shared.ts";

const settingsSchema = z.strictObject({ format: z.enum(imageTypes), quality, background: colour });
export type ConvertSettings = z.infer<typeof settingsSchema>;

export const convertTool = defineTool<ConvertSettings>({
  ...imageManifest,
  id: "I03",
  slug: "convert-images",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { format: "image/webp", quality: 82, background: white },
  plan: (sources, settings) => planEach(sources, ({ width, height }) => ({ width, height, ...settings })),
});
