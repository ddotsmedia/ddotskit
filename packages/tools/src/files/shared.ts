import { baseName, extensionOf, safePath } from "@ddotskit/engine";

/** Provisional limits, to be tuned with memory measurements on real phones. */
export const fileLimits = { maxFiles: 1000, maxBytesPerFile: 500_000_000, maxTotalBytes: 1_000_000_000 };

export const filesManifest = {
  version: 1,
  studio: "files" as const,
  acceptedTypes: ["*/*"],
  outputTypes: ["*/*"],
  mode: "on-device" as const,
  limits: fileLimits,
};

/** The person's own path, made safe for every system. */
export const pathOf = ({ path }: { path: string }) => safePath(path) ?? `${baseName(path)}${extensionOf(path)}`;
