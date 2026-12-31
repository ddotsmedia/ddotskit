const bytesPerPixel = 4;

export interface MemoryPlan {
  workers: number;
  /** An estimate of decoded pixels held at once. */
  peakBytes: number;
}

export function planMemory(pixelCounts: readonly number[], device: { cores: number; memoryGb?: number | undefined; phone: boolean }): MemoryPlan {
  const largest = Math.max(0, ...pixelCounts);
  // The decoded picture, its half-size step, and the output while it is encoded and reopened.
  const perWorker = largest * bytesPerPixel * 1.75;
  const constrained = device.phone || (device.memoryGb !== undefined && device.memoryGb <= 4);
  const budget = 700_000_000;
  const byMemory = Math.floor(budget / Math.max(1, perWorker));
  const workers = constrained ? 1 : Math.max(1, Math.min(3, device.cores - 1, byMemory, Math.max(1, pixelCounts.length)));
  return { workers, peakBytes: Math.round(workers * perWorker) };
}
