import { uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { imageManifest, imagePath } from "./shared.ts";

export type { Metadata } from "@ddotskit/codecs/metadata";

const settingsSchema = z.strictObject({});
export type PhotoDetailsSettings = z.infer<typeof settingsSchema>;

export const photoDetailsTool = defineTool<PhotoDetailsSettings>({
  ...imageManifest,
  id: "I07",
  slug: "photo-details",
  capabilities: ["batch", "preview"],
  inspection: "notes",
  settingsSchema,
  defaults: {},
  plan(sources) {
    // The page says which pictures hold nothing. That is good news, not a problem.
    const telling = sources.filter(({ notes }) => notes && notes.blocks.length > 0);
    const names = uniqueFileNames(telling.map(({ path, image }) => imagePath(path, image!.type, image!.type)));
    const outputs = telling.map(({ id, image }, at) => {
      const { type, width, height } = image!;
      return { id: `${id}:without-notes`, sourceId: id, name: names[at]!, type, width, height, task: { kind: "without-notes" as const, format: type } };
    });
    return { outputs };
  },
});
