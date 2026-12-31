import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";

export { compareTexts, type LineChange, type LinePart } from "@ddotskit/codecs/text-diff";

/** The texts are never settings, so a saved recipe cannot carry them. */
const settingsSchema = z.strictObject({ ignoreCase: z.boolean(), ignoreSpaces: z.boolean() });
export type CompareTextSettings = z.infer<typeof settingsSchema>;

export const compareTextTool = defineTool<CompareTextSettings>({
  id: "D06",
  slug: "compare-text",
  version: 1,
  studio: "developer",
  acceptedTypes: [],
  outputTypes: [],
  mode: "on-device",
  limits: { maxFiles: 0, maxBytesPerFile: 0 },
  capabilities: ["preview", "undo"],
  inspection: "none",
  plan: () => ({ outputs: [] }),
  settingsSchema,
  defaults: { ignoreCase: false, ignoreSpaces: false },
});
