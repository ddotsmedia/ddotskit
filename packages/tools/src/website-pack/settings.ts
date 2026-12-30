import type { Recipe } from "@ddotskit/engine";
import { recipeSchemaVersion, unknownTokens } from "@ddotskit/engine";
import { z } from "zod";

z.config({ jitless: true });

export const outputTypes = ["image/webp", "image/jpeg", "image/png"] as const;
export type OutputType = (typeof outputTypes)[number];
export const extensions: Record<OutputType, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

export const widthRange = { min: 16, max: 4096, maxCount: 8 } as const;

// One schema per launch operation, so a saved recipe names the steps it really ran.
const resizeSettings = z.strictObject({
  widths: z
    .array(z.number().int().min(widthRange.min).max(widthRange.max))
    .min(1)
    .max(widthRange.maxCount)
    .refine((widths) => new Set(widths).size === widths.length),
  enlarge: z.boolean(),
});
const convertSettings = z.strictObject({ format: z.enum(outputTypes), quality: z.number().int().min(1).max(100) });
const renameSettings = z.strictObject({
  pattern: z.string().trim().min(1).max(120).refine((pattern) => unknownTokens(pattern).length === 0),
});
const zipSettings = z.strictObject({ manifest: z.literal(true) });

export const packSettingsSchema = z.strictObject({ ...resizeSettings.shape, ...convertSettings.shape, ...renameSettings.shape });
export type PackSettings = z.infer<typeof packSettingsSchema>;

export const defaultPackSettings: PackSettings = {
  widths: [480, 960, 1600],
  enlarge: false,
  format: "image/webp",
  quality: 82,
  pattern: "{base}-{width}",
};

export function toRecipe(id: string, name: string, settings: PackSettings): Recipe {
  const { widths, enlarge, format, quality, pattern } = settings;
  return {
    schemaVersion: recipeSchemaVersion,
    id,
    name,
    steps: [
      { toolId: "I01", toolVersion: 1, settings: { widths, enlarge } },
      { toolId: "I03", toolVersion: 1, settings: { format, quality } },
      { toolId: "F01", toolVersion: 1, settings: { pattern } },
      { toolId: "F03", toolVersion: 1, settings: { manifest: true } },
    ],
  };
}

/** Returns undefined for a recipe this workflow cannot run exactly as written. */
export function fromRecipe(recipe: Recipe): PackSettings | undefined {
  const order = recipe.steps.map((step) => `${step.toolId}@${step.toolVersion}`).join(" ");
  if (order !== "I01@1 I03@1 F01@1 F03@1") return undefined;
  const [resize, convert, rename, zip] = recipe.steps.map((step) => step.settings);
  if (!zipSettings.safeParse(zip).success) return undefined;
  const settings = packSettingsSchema.safeParse({ ...resize, ...convert, ...rename });
  return settings.success ? settings.data : undefined;
}
