import { applyPattern, baseName, uniqueNames } from "@ddotskit/engine";
import { extensions, imageLimits, imageTypes, white } from "../image/shared.ts";
import { withTask, type Plan, type ReadySource, type Workflow } from "../runtime/workflow.ts";
import { defaultPackSettings, fromRecipe, packSettingsSchema, toRecipe, type PackSettings } from "./settings.ts";

export function planPack(sources: readonly ReadySource[], { widths, enlarge, format, quality, pattern }: PackSettings): Plan {
  const bases = uniqueNames(sources.map(({ path }) => baseName(path)));
  const extension = extensions[format];
  const drafts = sources.flatMap(({ id, image }, index) =>
    [...widths]
      .sort((a, b) => a - b)
      .filter((width) => enlarge || width <= image!.width)
      .map((width) => {
        const height = Math.max(1, Math.round((image!.height * width) / image!.width));
        return { id, width, height, stem: applyPattern(pattern, { base: bases[index]!, width, height, format: extension, index: index + 1 }) };
      }),
  );
  const stems = uniqueNames(drafts.map(({ stem }) => stem));
  const planned = new Set(drafts.map(({ id }) => id));
  return {
    outputs: drafts.map(({ id, width, height }, at) =>
      withTask({ sourceId: id, name: `${stems[at]!}.${extension}`, type: format, width, height }, { kind: "image", width, height, format, quality, background: white }),
    ),
    problems: sources.filter(({ id }) => !planned.has(id)).map(({ id }) => ({ sourceId: id, reason: "too-small" })),
  };
}

export const websitePack: Workflow<PackSettings> = {
  slug: "website-image-pack",
  acceptedTypes: imageTypes,
  outputTypes: imageTypes,
  limits: imageLimits,
  inspection: "image",
  settingsSchema: packSettingsSchema,
  defaults: defaultPackSettings,
  plan: planPack,
  toRecipe,
  fromRecipe,
};
