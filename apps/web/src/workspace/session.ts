import { PackSession } from "@ddotskit/tools/website-pack";

let encoder: Promise<WebAssembly.Module> | undefined;

function loadWebpEncoder(): Promise<WebAssembly.Module> {
  encoder ??= fetch(process.env.NEXT_PUBLIC_WEBP_ENCODER!).then((response) => {
    if (!response.ok) throw new Error("The WebP encoder did not load");
    return WebAssembly.compileStreaming(response);
  });
  // A failed download must not block the next try.
  encoder.catch(() => (encoder = undefined));
  return encoder;
}

function readDevice() {
  if (typeof window === "undefined") return { cores: 1, phone: true };
  const { hardwareConcurrency, deviceMemory } = navigator as Navigator & { deviceMemory?: number };
  return { cores: hardwareConcurrency || 2, memoryGb: deviceMemory, phone: matchMedia("(pointer: coarse)").matches };
}

let session: PackSession | undefined;

/** One session per page load, so files chosen on the home page are still there in the workspace. */
export const getPackSession = () =>
  (session ??= new PackSession({ createWorker: () => new Worker(process.env.NEXT_PUBLIC_PACK_WORKER!), loadWebpEncoder, device: readDevice() }));

export const canProcessImages = () =>
  typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof createImageBitmap !== "undefined" && typeof WebAssembly !== "undefined";

/**
 * Redraws at most once per frame while images are being made. Other changes are shown at once,
 * because text fields need that to keep the cursor in place.
 */
export function subscribe(listener: () => void): () => void {
  const current = getPackSession();
  let frame = 0;
  const unsubscribe = current.subscribe(() => {
    if (current.getSnapshot().job?.status !== "running") {
      cancelAnimationFrame(frame);
      frame = 0;
      listener();
    } else {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        listener();
      });
    }
  });
  return () => {
    cancelAnimationFrame(frame);
    unsubscribe();
  };
}
