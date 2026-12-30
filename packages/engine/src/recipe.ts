import { z } from "zod";

z.config({ jitless: true });

export const recipeSchemaVersion = 1;
/** Keeps shared links short enough for chat apps and browsers. */
export const maxSharedRecipeLength = 6000;

// Recipes describe work. They must never carry files, locations or addresses.
const looksLikeLocation = /^\s*(blob:|data:|file:|https?:|[a-z]:[\\/]|\\\\|~\/|\/(users|home|tmp|var|private|mnt|volumes)\/)/i;
const settingText = z
  .string()
  .max(500)
  .refine((text) => !looksLikeLocation.test(text), "Recipes cannot contain links or file locations");
const settingScalar = z.union([settingText, z.number(), z.boolean(), z.null()]);
const settingValue = z.union([settingScalar, z.array(settingScalar).max(100)]);

export const recipeSchema = z.strictObject({
  schemaVersion: z.literal(recipeSchemaVersion),
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  steps: z
    .array(
      z.strictObject({
        toolId: z.string().regex(/^[A-Z]\d{2}$/),
        toolVersion: z.number().int().positive(),
        settings: z.record(z.string().max(60), settingValue),
      }),
    )
    .min(1)
    .max(20),
});

export type Recipe = z.infer<typeof recipeSchema>;
export type Migration = (recipe: Record<string, unknown>) => Record<string, unknown>;

export type RecipeResult =
  /** `previous` is kept by the caller until the migrated copy is saved. */
  | { ok: true; recipe: Recipe; previous?: unknown }
  | { ok: false; reason: "invalid" | "newer-version" };

/** `migrations[n]` turns version n into version n + 1. */
export function readRecipe(value: unknown, migrations: Readonly<Record<number, Migration>> = {}): RecipeResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { ok: false, reason: "invalid" };
  let current: Record<string, unknown> = { ...value };
  const startVersion = current.schemaVersion;
  if (typeof startVersion !== "number" || !Number.isInteger(startVersion)) return { ok: false, reason: "invalid" };
  if (startVersion > recipeSchemaVersion) return { ok: false, reason: "newer-version" };
  for (let version = startVersion; version < recipeSchemaVersion; version++) {
    const migrate = migrations[version];
    if (!migrate) return { ok: false, reason: "invalid" };
    current = { ...migrate(current), schemaVersion: version + 1 };
  }
  const parsed = recipeSchema.safeParse(current);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  return startVersion === recipeSchemaVersion
    ? { ok: true, recipe: parsed.data }
    : { ok: true, recipe: parsed.data, previous: value };
}

/** Text for the part of a link after `#`, which browsers do not send to servers. */
export function encodeRecipe(recipe: Recipe): string {
  const bytes = new TextEncoder().encode(JSON.stringify(recipeSchema.parse(recipe)));
  const text = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  const encoded = text.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  if (encoded.length > maxSharedRecipeLength) throw new Error("This recipe is too large to share as a link");
  return encoded;
}

export function decodeRecipe(text: string, migrations?: Readonly<Record<number, Migration>>): RecipeResult {
  if (text.length > maxSharedRecipeLength) return { ok: false, reason: "invalid" };
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return readRecipe(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), migrations);
  } catch {
    return { ok: false, reason: "invalid" };
  }
}
