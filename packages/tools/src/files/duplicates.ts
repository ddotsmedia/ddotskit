import { uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { fileLimits, filesManifest, pathOf } from "./shared.ts";

/**
 * Nothing to set. Leaving copies out is a choice about files on screen, never a setting, so a saved
 * recipe cannot drop files that nobody has confirmed.
 */
const settingsSchema = z.strictObject({});
export type DuplicatesSettings = z.infer<typeof settingsSchema>;

/** Groups files with exactly the same content. */
export function sameContent<S extends { fingerprint: string }>(sources: readonly S[]): S[][] {
  const groups = new Map<string, S[]>();
  for (const source of sources) {
    const group = groups.get(source.fingerprint);
    if (group) group.push(source);
    else groups.set(source.fingerprint, [source]);
  }
  return [...groups.values()];
}

export const duplicatesTool = defineTool<DuplicatesSettings>({
  ...filesManifest,
  // The browser can only fingerprint a file that is wholly in memory.
  limits: { ...fileLimits, maxBytesPerFile: 200_000_000 },
  id: "F02",
  slug: "find-duplicate-files",
  capabilities: ["batch", "undo"],
  inspection: "content",
  settingsSchema,
  defaults: {},
  plan(sources) {
    const names = uniqueFileNames(sources.map(pathOf));
    return { outputs: sources.map(({ id, type }, at) => ({ id, sourceId: id, name: names[at]!, type })) };
  },
});
