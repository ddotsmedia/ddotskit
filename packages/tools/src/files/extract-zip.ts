import { safePath, uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { typeFor } from "../runtime/types.ts";
import { defineTool, type Plan, type PlannedOutput } from "../runtime/workflow.ts";
import { fileLimits, filesManifest } from "./shared.ts";

const settingsSchema = z.strictObject({ keepFolders: z.boolean() });
export type ExtractZipSettings = z.infer<typeof settingsSchema>;

export const extractZipTool = defineTool<ExtractZipSettings>({
  ...filesManifest,
  id: "F04",
  slug: "extract-zip",
  acceptedTypes: ["application/zip"],
  limits: { ...fileLimits, maxFiles: 20, maxEntries: 2000, maxExpandedBytes: 1_000_000_000 },
  capabilities: ["batch", "undo"],
  inspection: "archive",
  settingsSchema,
  defaults: { keepFolders: true },
  plan(sources, { keepFolders }) {
    const problems: NonNullable<Plan["problems"]> = [];
    const outputs = sources.flatMap(({ id, entries = [] }) =>
      entries.flatMap((entry, at): PlannedOutput[] => {
        // Folders appear on their own in many archives, and hold nothing.
        if (entry.name.endsWith("/") && entry.bytes === 0) return [];
        const path = safePath(entry.name);
        const reason = entry.problem ?? (path === undefined ? "unsafe-path" : undefined);
        if (reason) {
          problems.push({ sourceId: id, reason, entry: entry.name });
          return [];
        }
        const name = keepFolders ? path! : path!.split("/").at(-1)!;
        return [{ id: `${id}:${at}`, sourceId: id, name, type: typeFor(name), bytes: entry.bytes, task: { kind: "entry", entry } }];
      }),
    );
    const names = uniqueFileNames(outputs.map(({ name }) => name));
    return { outputs: outputs.map((output, at) => ({ ...output, name: names[at]! })), problems };
  },
});
