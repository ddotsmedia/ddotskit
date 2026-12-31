import { uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { filesManifest, pathOf } from "./shared.ts";

const settingsSchema = z.strictObject({ compress: z.boolean(), manifest: z.boolean() });
export type CreateZipSettings = z.infer<typeof settingsSchema>;

export const createZipTool = defineTool<CreateZipSettings>({
  ...filesManifest,
  id: "F03",
  slug: "create-zip",
  outputTypes: ["application/zip"],
  capabilities: ["batch", "undo"],
  inspection: "none",
  settingsSchema,
  defaults: { compress: true, manifest: true },
  plan(sources) {
    const names = uniqueFileNames(sources.map(pathOf));
    return { outputs: sources.map(({ id, type }, at) => ({ id, sourceId: id, name: names[at]!, type })) };
  },
  archive: (settings) => settings,
});
