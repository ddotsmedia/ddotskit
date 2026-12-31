import { workflowBySlug } from "@ddotskit/tools/catalog";
import { Session } from "@ddotskit/tools/runtime";

let encoder: Promise<ArrayBuffer> | undefined;

function loadWebpEncoder(): Promise<ArrayBuffer> {
  encoder ??= fetch(process.env.NEXT_PUBLIC_WEBP_ENCODER!).then((response) => {
    if (!response.ok) throw new Error("The WebP encoder did not load");
    return response.arrayBuffer();
  });
  // A failed download must not block the next try.
  encoder.catch(() => (encoder = undefined));
  return encoder;
}

/** Next.js replaces each name with its value, so they cannot be looked up in a loop. */
const workers = { files: process.env.NEXT_PUBLIC_FILE_WORKER, pdf: process.env.NEXT_PUBLIC_PDF_WORKER, tables: process.env.NEXT_PUBLIC_TABLE_WORKER, data: process.env.NEXT_PUBLIC_DATA_WORKER };

function readDevice() {
  if (typeof window === "undefined") return { cores: 1, phone: true };
  const { hardwareConcurrency, deviceMemory } = navigator as Navigator & { deviceMemory?: number };
  return { cores: hardwareConcurrency || 2, memoryGb: deviceMemory, phone: matchMedia("(pointer: coarse)").matches };
}

const sessions = new Map<string, { session: Session<unknown>; subscribe: (listener: () => void) => () => void }>();

/** One session per tool and page load, so files stay open while the person looks at other pages. */
export function openSession(slug: string) {
  let open = sessions.get(slug);
  if (!open) {
    const session = new Session(workflowBySlug(slug)!, { createWorker: (kind) => new Worker(workers[kind]!), loadWebpEncoder, device: readDevice() });
    open = { session, subscribe: (listener) => subscribe(session, listener) };
    // Pages are also drawn while the website is built, where nothing must be shared.
    if (typeof window !== "undefined") sessions.set(slug, open);
  }
  return open;
}

export function forgetSessions(): void {
  for (const { session } of sessions.values()) {
    session.resetToDefaults();
    // Also forgets the undo history, so it comes last.
    session.clear();
  }
}

export const canProcessFiles = () =>
  typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof createImageBitmap !== "undefined" && typeof WebAssembly !== "undefined";

/**
 * Redraws at most once per frame while files are being made. Other changes are shown at once,
 * because text fields need that to keep the cursor in place.
 */
function subscribe(current: Session<unknown>, listener: () => void): () => void {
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
