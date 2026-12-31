import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";

export { readToken, type Token, type TokenProblem } from "@ddotskit/codecs/token";

/** A token opens accounts, so it is never a setting and never leaves the memory of the page. */
const settingsSchema = z.strictObject({});
export type TokenSettings = z.infer<typeof settingsSchema>;

export const tokenTool = defineTool<TokenSettings>({
  id: "D07",
  slug: "decode-token",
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
  defaults: {},
});
