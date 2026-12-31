import { z } from "zod";

// Zod's compiled validators use `new Function`, which the site's content policy blocks.
z.config({ jitless: true });

export const studios = ["image", "files", "pdf", "tables", "developer", "design"] as const;
export type Studio = (typeof studios)[number];

const mime = z.string().regex(/^(\*\/\*|[a-z]+\/(\*|[a-z0-9][a-z0-9.+-]*))$/, "Use a MIME type such as image/png, image/* or */*");
const limit = z.number().int().positive();

/** What a tool declares about itself. Its name and search terms are messages, found by `id`. */
export const manifestSchema = z.strictObject({
  /** Launch ID from the product report, for example I01. */
  id: z.string().regex(/^[A-Z]\d{2}$/),
  version: z.number().int().positive(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  studio: z.enum(studios),
  /** Both are empty for a tool that works without files. */
  acceptedTypes: z.array(mime),
  outputTypes: z.array(mime),
  /** Remote processing needs its own approval, so only local modes exist. */
  mode: z.enum(["on-device", "on-device-after-download"]),
  limits: z.strictObject({
    maxFiles: limit.or(z.literal(0)),
    maxBytesPerFile: limit.or(z.literal(0)),
    maxTotalBytes: limit.optional(),
    maxPixelsPerFile: limit.optional(),
    maxPagesPerFile: limit.optional(),
    maxCells: limit.optional(),
    maxEntries: limit.optional(),
    maxExpandedBytes: limit.optional(),
  }),
  capabilities: z.array(z.enum(["batch", "preview", "undo", "offline"])),
}).refine(({ acceptedTypes, outputTypes, limits }) => (limits.maxFiles > 0 ? acceptedTypes.length > 0 && outputTypes.length > 0 : acceptedTypes.length === 0 && outputTypes.length === 0), "A tool that takes files must name their types, and one that takes none must not");

export type ManifestData = z.infer<typeof manifestSchema>;
export type Limits = ManifestData["limits"];
