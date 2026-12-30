import { z } from "zod";

// Zod's compiled validators use `new Function`, which the site's content policy blocks.
z.config({ jitless: true });

export const studios = ["image", "files", "pdf", "tables", "developer", "design"] as const;
export type Studio = (typeof studios)[number];

const mime = z.string().regex(/^[a-z]+\/(\*|[a-z0-9][a-z0-9.+-]*)$/, "Use a MIME type such as image/png or image/*");
const limit = z.number().int().positive();

export const manifestSchema = z.strictObject({
  /** Launch ID from the product report, for example I01. */
  id: z.string().regex(/^[A-Z]\d{2}$/),
  version: z.number().int().positive(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  studio: z.enum(studios),
  titleKey: z.string().min(1),
  /** Message keys, so search terms are translated like any other text. */
  aliasKeys: z.array(z.string().min(1)),
  acceptedTypes: z.array(mime).min(1),
  outputTypes: z.array(mime).min(1),
  /** Remote processing needs its own approval, so only local modes exist. */
  mode: z.enum(["on-device", "on-device-after-download"]),
  limits: z.strictObject({
    maxFiles: limit,
    maxBytesPerFile: limit,
    maxPixelsPerFile: limit.optional(),
    maxPagesPerFile: limit.optional(),
    maxEntries: limit.optional(),
    maxExpandedBytes: limit.optional(),
  }),
  capabilities: z.array(z.enum(["batch", "preview", "undo", "offline"])),
});

export type ManifestData = z.infer<typeof manifestSchema>;

export interface Processor<Settings> {
  /** Runs in a worker without network access. */
  process(input: ProcessorInput, settings: Settings, context: ProcessorContext): Promise<ProducedFile[]>;
}

export interface ProcessorInput {
  itemId: string;
  type: string;
  bytes: Uint8Array;
}

export interface ProcessorContext {
  signal: AbortSignal;
  /** A share of this item's work, from 0 to 1. */
  progress(share: number): void;
}

export interface ProducedFile {
  type: string;
  bytes: Uint8Array;
  width?: number;
  height?: number;
  pageCount?: number;
}

export interface ToolManifest<Settings = unknown> extends ManifestData {
  settingsSchema: z.ZodType<Settings>;
  loadProcessor: () => Promise<Processor<Settings>>;
}

/** Checks a manifest when it is defined, so a malformed one fails the build. */
export function defineTool<Settings>(manifest: ToolManifest<Settings>): ToolManifest<Settings> {
  const { settingsSchema, loadProcessor, ...data } = manifest;
  return { ...manifestSchema.parse(data), settingsSchema, loadProcessor };
}
