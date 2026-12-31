import type { Area } from "@ddotskit/codecs/image";
import type { ImageInfo, ImageType } from "@ddotskit/codecs/probe";
import { baseName, uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { extensions, imageManifest, imageTypes, quality, white } from "../image/shared.ts";
import { defineTool, withTask, type Edits, type Frame } from "../runtime/workflow.ts";

/** Shares of the picture that a platform covers or cuts away, checked in December 2026. */
interface Safe {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
const sides = (share: number): Safe => ({ top: 0, right: share, bottom: 0, left: share });

export const socialSizes = {
  portrait: { width: 1080, height: 1350, safe: sides((1 - 0.75 / 0.8) / 2) },
  square: { width: 1080, height: 1080, safe: sides(0.125) },
  story: { width: 1080, height: 1920, safe: { top: 0.14, right: 0.06, bottom: 0.35, left: 0.06 } },
  link: { width: 1200, height: 630 },
  wide: { width: 1600, height: 900 },
  video: { width: 1280, height: 720 },
  pin: { width: 1000, height: 1500 },
} as const satisfies Record<string, { width: number; height: number; safe?: Safe }>;
export type SocialSize = keyof typeof socialSizes;
export const socialSizeIds = Object.keys(socialSizes) as [SocialSize, ...SocialSize[]];
export const safeAreaOf = (id: SocialSize): Safe | undefined => (socialSizes[id] as { safe?: Safe }).safe;

const settingsSchema = z.strictObject({ sizes: z.array(z.enum(socialSizeIds)).min(1).max(socialSizeIds.length), format: z.enum(imageTypes), quality });
export type SocialSettings = z.infer<typeof settingsSchema>;

export const middle: Frame = { x: 0.5, y: 0.5, zoom: 1 };
export const maxZoom = 4;
export const frameOf = ({ frames }: Edits, sourceId: string, size: SocialSize): Frame => frames?.[sourceId]?.[size] ?? middle;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** The part of the picture that fills one size. The frame always stays inside the picture. */
export function frameArea(image: Pick<ImageInfo, "width" | "height">, id: SocialSize, { x, y, zoom }: Frame): Area {
  const ratio = socialSizes[id].width / socialSizes[id].height;
  const wide = Math.min(image.width, image.height * ratio) / clamp(zoom, 1, maxZoom);
  const width = clamp(Math.round(wide), 1, image.width);
  const height = clamp(Math.round(wide / ratio), 1, image.height);
  return { width, height, x: clamp(Math.round(x * image.width - width / 2), 0, image.width - width), y: clamp(Math.round(y * image.height - height / 2), 0, image.height - height) };
}

/** Moves a frame by picture pixels and returns a centre that is really reachable, so dragging back responds at once. */
export function moveFrame(image: Pick<ImageInfo, "width" | "height">, id: SocialSize, frame: Frame, dx: number, dy: number): Frame {
  const area = frameArea(image, id, { ...frame, x: frame.x + dx / image.width, y: frame.y + dy / image.height });
  return { ...frame, x: (area.x + area.width / 2) / image.width, y: (area.y + area.height / 2) / image.height };
}

export const socialTool = defineTool<SocialSettings>({
  ...imageManifest,
  id: "G04",
  slug: "social-media-images",
  studio: "design",
  limits: { ...imageManifest.limits, maxFiles: 50 },
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { sizes: ["portrait", "square", "story", "link"], format: "image/jpeg", quality: 88 },
  plan(sources, { sizes, format, quality }, edits) {
    const drafts = sources.flatMap((source) => socialSizeIds.filter((id) => sizes.includes(id)).map((id) => ({ source, id })));
    const names = uniqueFileNames(drafts.map(({ source, id }) => `${baseName(source.path)}-${id}.${extensions[format as ImageType]}`));
    return {
      outputs: drafts.map(({ source, id }, at) => {
        const { width, height } = socialSizes[id];
        const area = frameArea(source.image!, id, frameOf(edits, source.id, id));
        return withTask({ sourceId: source.id, name: names[at]!, type: format, width, height }, { kind: "image", area, width, height, format, quality, background: white });
      }),
    };
  },
});
