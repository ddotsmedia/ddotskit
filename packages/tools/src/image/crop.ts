import type { Area } from "@ddotskit/codecs/image";
import type { ImageInfo } from "@ddotskit/codecs/probe";
import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { imageManifest, planEach, quality, white } from "./shared.ts";

export const cropRatios = ["free", "1:1", "4:3", "3:2", "16:9", "3:4", "2:3", "9:16"] as const;
export type CropRatio = (typeof cropRatios)[number];

const share = z.number().min(0).max(1);
const settingsSchema = z
  // Shares of the picture, so one recipe fits pictures of different sizes.
  .strictObject({ ratio: z.enum(cropRatios), x: share, y: share, width: share.min(0.001), height: share.min(0.001), quality })
  .refine(({ x, y, width, height }) => x + width <= 1.000001 && y + height <= 1.000001);

export type CropSettings = z.infer<typeof settingsSchema>;

export function ratioValue(ratio: CropRatio): number | undefined {
  if (ratio === "free") return undefined;
  const [width, height] = ratio.split(":").map(Number);
  return width! / height!;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Turns the shares into whole pixels of one picture. A fixed ratio stays centred on the chosen area. */
export function cropArea(image: Pick<ImageInfo, "width" | "height">, { ratio, x, y, width, height }: CropSettings): Area {
  let wide = width * image.width;
  let high = height * image.height;
  const value = ratioValue(ratio);
  if (value !== undefined) {
    if (wide / high > value) wide = high * value;
    else high = wide / value;
  }
  const size = { width: clamp(Math.round(wide), 1, image.width), height: clamp(Math.round(high), 1, image.height) };
  const place = (start: number, length: number, own: number, taken: number, rounded: number) => clamp(Math.round((start + length / 2) * own - taken / 2), 0, own - rounded);
  return { x: place(x, width, image.width, wide, size.width), y: place(y, height, image.height, high, size.height), ...size };
}

/** Describes an area in pixels of one picture as settings for all of them. */
export function toShares(image: Pick<ImageInfo, "width" | "height">, area: Area): Pick<CropSettings, "x" | "y" | "width" | "height"> {
  const width = clamp(Math.round(area.width), 1, image.width);
  const height = clamp(Math.round(area.height), 1, image.height);
  return {
    x: clamp(Math.round(area.x), 0, image.width - width) / image.width,
    y: clamp(Math.round(area.y), 0, image.height - height) / image.height,
    width: width / image.width,
    height: height / image.height,
  };
}

/** The largest centred area with this ratio. */
export function largestArea(image: Pick<ImageInfo, "width" | "height">, ratio: CropRatio): Pick<CropSettings, "x" | "y" | "width" | "height"> {
  const area = cropArea(image, { ratio, x: 0, y: 0, width: 1, height: 1, quality: 1 });
  return toShares(image, area);
}

export const cropTool = defineTool<CropSettings>({
  ...imageManifest,
  id: "I02",
  slug: "crop-images",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { ratio: "free", x: 0.1, y: 0.1, width: 0.8, height: 0.8, quality: 90 },
  plan: (sources, settings) =>
    planEach(sources, (image) => {
      const area = cropArea(image, settings);
      return { area, width: area.width, height: area.height, format: image.type, quality: settings.quality, background: white };
    }),
});

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "move";

/** Moves one edge or corner of an area, in pixels of the picture. The opposite side stays where it is. */
export function dragArea(image: Pick<ImageInfo, "width" | "height">, area: Area, handle: Handle, dx: number, dy: number, ratio: CropRatio): Area {
  if (handle === "move") {
    return { ...area, x: clamp(Math.round(area.x + dx), 0, image.width - area.width), y: clamp(Math.round(area.y + dy), 0, image.height - area.height) };
  }
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  const [west, east, north, south] = [..."wens"].map((side) => handle.includes(side));
  let width = clamp(Math.round(area.width + (west ? -dx : east ? dx : 0)), 1, west ? right : image.width - area.x);
  let height = clamp(Math.round(area.height + (north ? -dy : south ? dy : 0)), 1, north ? bottom : image.height - area.y);
  const value = ratioValue(ratio);
  if (value !== undefined) {
    // The larger movement decides, and the room that is left limits it.
    const wanted = Math.max(width, height * value);
    const room = Math.min(west ? right : image.width - area.x, (north ? bottom : image.height - area.y) * value);
    width = clamp(Math.round(Math.min(wanted, room)), 1, image.width);
    height = clamp(Math.round(width / value), 1, image.height);
  }
  return { x: west ? right - width : area.x, y: north ? bottom - height : area.y, width, height };
}
