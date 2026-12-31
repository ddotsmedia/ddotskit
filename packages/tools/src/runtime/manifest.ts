import { uniqueFileNames, type Recipe } from "@ddotskit/engine";
import type { PlannedOutput } from "./workflow.ts";
import type { Result } from "./protocol.ts";

export interface ManifestInput {
  recipe: Recipe;
  files: readonly { output: PlannedOutput; sourceName: string; result: Result }[];
  failed: readonly { sourceName: string; reason: string; entry?: string }[];
  leftOut: readonly { sourceName: string; sameAs: string }[];
}

/** The receipt inside the ZIP. It stays with the user, so it may name their files. */
export function buildManifest({ recipe, files, failed, leftOut }: ManifestInput): { name: string; text: string } {
  const manifest = {
    manifestVersion: 1,
    recipe,
    totals: { files: files.length, bytes: files.reduce((sum, { result }) => sum + result.content.size, 0) },
    files: files.map(({ output, sourceName, result: { content, width, height, note } }) => ({
      name: output.name,
      source: sourceName,
      type: output.type,
      ...(width !== undefined && { width, height }),
      bytes: content.size,
      ...(note && { note }),
    })),
    failed,
    ...(leftOut.length > 0 && { leftOut }),
  };
  // The person's own files may include a manifest.json, which must keep its name.
  const name = uniqueFileNames([...files.map(({ output }) => output.name), "manifest.json"]).at(-1)!;
  return { name, text: `${JSON.stringify(manifest, null, 2)}\n` };
}
