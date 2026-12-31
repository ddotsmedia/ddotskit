import type { imageTypes } from "@ddotskit/tools/image";

export const formatNames: Record<(typeof imageTypes)[number], string> = { "image/webp": "WebP", "image/jpeg": "JPEG", "image/png": "PNG" };
