import type { PDFDocumentProxy } from "pdfjs-dist";

type PdfJs = typeof import("pdfjs-dist");
let library: Promise<{ pdfjs: PdfJs; worker: InstanceType<PdfJs["PDFWorker"]> }> | undefined;

/** Loaded only when a PDF is on screen. */
function load() {
  library ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((module) => {
    const pdfjs = module as PdfJs;
    return { pdfjs, worker: new pdfjs.PDFWorker({ port: new Worker(process.env.NEXT_PUBLIC_PDF_VIEW_WORKER!) as unknown as null }) };
  });
  // A failed download must not block the next try.
  library.catch(() => (library = undefined));
  return library;
}

const opened = new Map<File, Promise<PDFDocumentProxy>>();

function open(file: File, password: string | undefined): Promise<PDFDocumentProxy> {
  let document = opened.get(file);
  if (!document) {
    document = load().then(({ pdfjs, worker }) => {
      const parts = process.env.NEXT_PUBLIC_PDF_PARTS!;
      // Reads only the parts of the file that the shown pages need.
      const range = new pdfjs.PDFDataRangeTransport(file.size, null);
      range.requestDataRange = (begin: number, end: number) =>
        void file.slice(begin, end).arrayBuffer().then((data) => range.onDataRange(begin, new Uint8Array(data)));
      return pdfjs.getDocument({ range, worker, password: password ?? "", rangeChunkSize: 1 << 18, disableAutoFetch: true, disableStream: true, useWorkerFetch: false, cMapUrl: `${parts}cmaps/`, standardFontDataUrl: `${parts}standard_fonts/`, wasmUrl: `${parts}wasm/`, verbosity: 0 }).promise;
    });
    opened.set(file, document);
  }
  return document;
}

/** Closes documents that are no longer on screen. */
export function keepOnly(files: readonly File[]): void {
  for (const [file, document] of opened) {
    if (files.includes(file)) continue;
    opened.delete(file);
    document.then((open) => open.loadingTask.destroy()).catch(() => undefined);
  }
}

/** Pages are drawn one after another, so scrolling stays smooth. */
let queue: Promise<unknown> = Promise.resolve();

export function drawPage(canvas: HTMLCanvasElement, { file, password, page, size, wanted }: { file: File; password: string | undefined; page: number; size: number; wanted: () => boolean }): Promise<boolean> {
  const drawn = queue.then(async () => {
    if (!wanted()) return false;
    const document = await open(file, password);
    const proxy = await document.getPage(page + 1);
    const natural = proxy.getViewport({ scale: 1 });
    const viewport = proxy.getViewport({ scale: (size * Math.min(2, devicePixelRatio)) / Math.max(natural.width, natural.height) });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    await proxy.render({ canvas, viewport }).promise;
    proxy.cleanup();
    return true;
  });
  queue = drawn.catch(() => undefined);
  return drawn;
}
