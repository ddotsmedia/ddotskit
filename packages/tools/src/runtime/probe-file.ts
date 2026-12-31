import { probeImage, type ImageInfo } from "@ddotskit/codecs/probe";

export async function probeFile(file: File): Promise<ImageInfo | undefined> {
  // Most headers are near the start, so a large file is only read in full when needed.
  const start = probeImage(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer()));
  return start ?? (file.size > 256 * 1024 ? probeImage(new Uint8Array(await file.arrayBuffer())) : undefined);
}
