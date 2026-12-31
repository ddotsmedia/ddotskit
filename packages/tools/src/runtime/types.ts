import { extensionOf } from "@ddotskit/engine";
import { typeMatches } from "@ddotskit/registry";

const byExtension: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".zip": "application/zip",
  ".pdf": "application/pdf",
  ".csv": "text/csv",
  ".tsv": "text/tab-separated-values",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".txt": "text/plain",
  ".json": "application/json",
  ".html": "text/html",
  ".css": "text/css",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

/** Windows reports ZIP and CSV files under types of its own, so the extension comes first. */
export const typeFor = (name: string, reported = "") => byExtension[extensionOf(name).toLowerCase()] ?? (reported || "application/octet-stream");

export const accepts = (patterns: readonly string[], type: string) => patterns.some((pattern) => typeMatches(pattern, type));
