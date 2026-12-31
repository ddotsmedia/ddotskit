import { contrast, fromOklch, toOklch } from "@ddotskit/codecs/colour";
import { z } from "zod";
import { colour } from "../image/shared.ts";
import { defineTool } from "../runtime/workflow.ts";

/** The names that design systems use, from almost white to almost black. */
export const scaleSteps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export const scaleFormats = ["css", "tailwind", "json"] as const;

const settingsSchema = z.strictObject({ colour, name: z.string().regex(/^[a-z][a-z0-9-]{0,29}$/), format: z.enum(scaleFormats) });
export type ScaleSettings = z.infer<typeof settingsSchema>;
export const isScaleName = (name: string) => settingsSchema.shape.name.safeParse(name).success;

export interface ScaleStep {
  step: (typeof scaleSteps)[number];
  colour: string;
  /** The person's own colour. */
  own: boolean;
  onWhite: number;
  onBlack: number;
}

const lightest = 0.975;
const darkest = 0.24;

/** Shades with even steps of lightness. The person's colour takes the step where it fits best and stays exactly as it is. */
export function colourScale(hex: string): ScaleStep[] {
  const { l, c, h } = toOklch(hex);
  const last = scaleSteps.length - 1;
  const usual = scaleSteps.map((_, at) => lightest + ((darkest - lightest) * at) / last);
  const home = usual.reduce((best, light, at) => (Math.abs(light - l) < Math.abs(usual[best]! - l) ? at : best), 0);
  return scaleSteps.map((step, at) => {
    // Runs evenly from the person's colour to each end. At an end, a colour beyond it keeps its place in the order.
    const [top, bottom] = [Math.max(lightest, l), Math.min(darkest, l)];
    const light = at === home ? l : at < home ? top + ((l - top) * at) / home : l + ((bottom - l) * (at - home)) / (last - home);
    // Very light and very dark shades look dirty with full colour.
    const strength = at === home ? 1 : at < home ? 0.12 + (0.88 * at) / home : 1 - (0.55 * (at - home)) / (last - home);
    const shade = at === home ? hex : fromOklch({ l: light, c: c * strength, h });
    return { step, colour: shade, own: at === home, onWhite: contrast(shade, "#ffffff"), onBlack: contrast(shade, "#000000") };
  });
}

export function scaleText(steps: readonly ScaleStep[], { name, format }: Pick<ScaleSettings, "name" | "format">): string {
  if (format === "json") return `${JSON.stringify({ [name]: Object.fromEntries(steps.map(({ step, colour: own }) => [step, own])) }, null, 2)}\n`;
  const lines = steps.map(({ step, colour: own }) => `  --${format === "tailwind" ? "color-" : ""}${name}-${step}: ${own};`);
  return `${format === "tailwind" ? "@theme" : ":root"} {\n${lines.join("\n")}\n}\n`;
}

export const scaleTool = defineTool<ScaleSettings>({
  id: "G06",
  slug: "colour-scale",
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
  defaults: { colour: "#6042de", name: "brand", format: "css" },
});
