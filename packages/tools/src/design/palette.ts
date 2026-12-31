import { hslText, rgbText } from "@ddotskit/codecs/colour";
import type { Swatch } from "@ddotskit/codecs/palette";
import { baseName, uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { imageManifest } from "../image/shared.ts";
import { defineTool } from "../runtime/workflow.ts";

export const paletteRange = { min: 2, max: 12 } as const;
export const paletteFormats = ["css", "json"] as const;
export type PaletteFormat = (typeof paletteFormats)[number];

const settingsSchema = z.strictObject({ count: z.number().int().min(paletteRange.min).max(paletteRange.max), format: z.enum(paletteFormats) });
export type PaletteSettings = z.infer<typeof settingsSchema>;

export function paletteText(swatches: readonly Swatch[], format: PaletteFormat): string {
  if (format === "css") return `:root {\n${swatches.map(({ hex }, at) => `  --colour-${at + 1}: ${hex};`).join("\n")}\n}\n`;
  return `${JSON.stringify(swatches.map(({ hex, share }) => ({ hex, rgb: rgbText(hex), hsl: hslText(hex), share: Math.round(share * 1000) / 1000 })), null, 2)}\n`;
}

export const paletteTool = defineTool<PaletteSettings>({
  ...imageManifest,
  id: "G01",
  slug: "image-palette",
  studio: "design",
  limits: { ...imageManifest.limits, maxFiles: 20 },
  outputTypes: ["text/css", "application/json"],
  inspection: "palette",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { count: 6, format: "css" },
  inspectOptions: ({ count }) => ({ palette: { count } }),
  plan(sources, { format }) {
    const coloured = sources.filter(({ palette }) => palette!.length > 0);
    const names = uniqueFileNames(coloured.map(({ path }) => `${baseName(path)}-palette.${format}`));
    return {
      outputs: coloured.map((source, at) => {
        const text = paletteText(source.palette!, format);
        const type = format === "css" ? "text/css" : "application/json";
        return { id: `${source.id}:${text}`, sourceId: source.id, name: names[at]!, type, task: { kind: "text", text, type } };
      }),
      problems: sources.filter((source) => !coloured.includes(source)).map(({ id }) => ({ sourceId: id, reason: "transparent" as const })),
    };
  },
});
