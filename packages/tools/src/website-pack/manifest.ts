import type { PlannedOutput } from "./plan.ts";
import { toRecipe, type PackSettings } from "./settings.ts";

export const manifestName = "manifest.json";

export interface ManifestInput {
  recipeName: string;
  settings: PackSettings;
  files: readonly { output: PlannedOutput; sourceName: string; bytes: number }[];
  failed: readonly { sourceName: string; reason: string }[];
}

/** The receipt inside the ZIP. It stays with the user, so it may name their files. */
export function buildManifest({ recipeName, settings, files, failed }: ManifestInput): string {
  const manifest = {
    manifestVersion: 1,
    recipe: toRecipe("website-pack", recipeName, settings),
    totals: { files: files.length, bytes: files.reduce((sum, file) => sum + file.bytes, 0) },
    files: files.map(({ output, sourceName, bytes }) => ({
      name: output.name,
      source: sourceName,
      type: output.type,
      width: output.width,
      height: output.height,
      bytes,
    })),
    failed,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
