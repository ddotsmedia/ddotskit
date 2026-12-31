import { contrast, nearestPassing } from "@ddotskit/codecs/colour";
import { z } from "zod";
import { colour } from "../image/shared.ts";
import { defineTool } from "../runtime/workflow.ts";

const settingsSchema = z.strictObject({ text: colour, background: colour });
export type ContrastSettings = z.infer<typeof settingsSchema>;

/** The levels of WCAG 2.2 that depend on contrast. */
export const contrastRules = [
  { id: "aaText", ratio: 4.5 },
  { id: "aaLarge", ratio: 3 },
  { id: "aaaText", ratio: 7 },
  { id: "aaaLarge", ratio: 4.5 },
  { id: "shapes", ratio: 3 },
] as const;

export function checkContrast({ text, background }: ContrastSettings) {
  const ratio = contrast(text, background);
  const targets = [4.5, 7].filter((target) => ratio < target);
  return {
    ratio,
    rules: contrastRules.map((rule) => ({ ...rule, passes: ratio >= rule.ratio })),
    /** The smallest change to one of the two colours that reaches the target. */
    fixes: targets.flatMap((target) => {
      const [newText, newBackground] = [nearestPassing(text, background, target), nearestPassing(background, text, target)];
      return [...(newText ? [{ target, settings: { text: newText, background } }] : []), ...(newBackground ? [{ target, settings: { text, background: newBackground } }] : [])];
    }),
  };
}

/** Works on two colours and needs no file. */
export const contrastTool = defineTool<ContrastSettings>({
  id: "G02",
  version: 1,
  slug: "contrast-checker",
  studio: "design",
  acceptedTypes: [],
  outputTypes: [],
  mode: "on-device",
  limits: { maxFiles: 0, maxBytesPerFile: 0 },
  capabilities: ["preview", "undo"],
  inspection: "none",
  settingsSchema,
  defaults: { text: "#5b6272", background: "#f3f4f6" },
  plan: () => ({ outputs: [] }),
});
