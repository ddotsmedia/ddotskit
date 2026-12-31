import { decodeText, encodeText, textCodes } from "@ddotskit/codecs/text-code";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";

export { textCodes, type TextCode, type TextCodeProblem } from "@ddotskit/codecs/text-code";

/** The text itself is never a setting, so a saved recipe cannot carry it. */
const settingsSchema = z.strictObject({ code: z.enum(textCodes), direction: z.enum(["encode", "decode"]) });
export type EncodeSettings = z.infer<typeof settingsSchema>;

export const longestText = 1_000_000;

export function convertText(text: string, { code, direction }: EncodeSettings) {
  return direction === "encode" ? { text: encodeText(text, code) } : decodeText(text, code);
}

export const encodeTool = defineTool<EncodeSettings>({
  id: "D05",
  version: 1,
  slug: "encode-text",
  studio: "developer",
  acceptedTypes: [],
  outputTypes: [],
  mode: "on-device",
  limits: { maxFiles: 0, maxBytesPerFile: 0 },
  capabilities: ["preview", "undo"],
  inspection: "none",
  settingsSchema,
  defaults: { code: "base64", direction: "encode" },
  plan: () => ({ outputs: [] }),
});
