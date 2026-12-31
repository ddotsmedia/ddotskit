import { z } from "zod";
import { colour } from "../image/shared.ts";
import { defineTool } from "../runtime/workflow.ts";

export const gradientKinds = ["linear", "radial", "conic"] as const;
export const mostStops = 6;
/** Colours and their places are two lists of the same length, because a recipe holds plain lists only. */
const settingsSchema = z
  .strictObject({ kind: z.enum(gradientKinds), angle: z.number().int().min(0).max(360), colours: z.array(colour).min(2).max(mostStops), places: z.array(z.number().int().min(0).max(100)), even: z.boolean() })
  .refine(({ colours, places }) => colours.length === places.length);
export type GradientSettings = z.infer<typeof settingsSchema>;

/** One line for every browser, and with even mixing a second one that newer browsers prefer. */
export function gradientCss({ kind, angle, colours, places, even }: GradientSettings): string[] {
  const list = colours.map((own, which) => ({ own, at: places[which]! })).sort((first, second) => first.at - second.at).map(({ own, at }) => `${own} ${at}%`).join(", ");
  const shape = { linear: `${angle}deg`, radial: "circle", conic: `from ${angle}deg` }[kind];
  return [shape, ...(even ? [`${shape} in oklab`] : [])].map((start) => `${kind}-gradient(${start}, ${list})`);
}

export const gradientTool = defineTool<GradientSettings>({
  id: "G07",
  slug: "css-gradient",
  version: 1,
  studio: "design",
  acceptedTypes: [],
  outputTypes: [],
  mode: "on-device",
  limits: { maxFiles: 0, maxBytesPerFile: 0 },
  capabilities: ["preview", "undo"],
  inspection: "none",
  plan: () => ({ outputs: [] }),
  settingsSchema,
  defaults: { kind: "linear", angle: 120, colours: ["#6042de", "#f7a072"], places: [0, 100], even: true },
});
