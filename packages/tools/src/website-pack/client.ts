import type { ImageInfo } from "@ddotskit/codecs/probe";
import type { WorkerFailure, WorkerMessage, WorkerRequest } from "./protocol.ts";

export class WorkerError extends Error {
  readonly code: WorkerFailure;
  constructor(code: WorkerFailure) {
    super(code);
    this.code = code;
  }
}

/** The part of `Worker` that is used, so tests can stand in for it. */
export type WorkerLike = Pick<Worker, "postMessage" | "terminate" | "onmessage" | "onerror">;

export interface ClientOptions {
  createWorker: () => WorkerLike;
  loadWebpEncoder: () => Promise<WebAssembly.Module>;
  /** A worker stopped by the system for using too much memory may never report it. */
  timeoutMs?: number;
}

/** Runs one request at a time in one worker, and replaces the worker after a crash. */
export class WorkerClient {
  readonly #options: ClientOptions;
  #worker: WorkerLike | undefined;
  #abort: (() => void) | undefined;

  constructor(options: ClientOptions) {
    this.#options = options;
  }

  probe(file: File): Promise<ImageInfo | undefined> {
    return this.#call({ type: "probe", file }) as Promise<ImageInfo | undefined>;
  }

  async make(request: Omit<Extract<WorkerRequest, { type: "make" }>, "type">, onOutput: (id: string, content: Blob) => void): Promise<void> {
    await this.#call({ type: "make", ...request }, onOutput);
  }

  zip(entries: { name: string; content: Blob }[], modified: Date): Promise<Blob> {
    return this.#call({ type: "zip", entries, modified }) as Promise<Blob>;
  }

  /** Stops at once, even in the middle of encoding, and frees the worker's memory. */
  stop(): void {
    this.#worker?.terminate();
    this.#worker = undefined;
    this.#abort?.();
  }

  #call(request: WorkerRequest, onOutput?: (id: string, content: Blob) => void): Promise<unknown> {
    if (this.#abort) throw new Error("The worker is busy");
    const worker = (this.#worker ??= this.#options.createWorker());
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout>;
      const finish = (settle: () => void) => {
        clearTimeout(timer);
        this.#abort = undefined;
        worker.onmessage = worker.onerror = null;
        settle();
      };
      const fail = (code: WorkerFailure) => finish(() => reject(new WorkerError(code)));
      const crash = () => {
        worker.terminate();
        this.#worker = undefined;
        fail("process");
      };
      const restartTimer = () => {
        clearTimeout(timer);
        timer = setTimeout(crash, this.#options.timeoutMs ?? 120_000);
      };
      this.#abort = () => fail("process");
      worker.onerror = crash;
      worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        restartTimer();
        switch (data.type) {
          case "output":
            onOutput?.(data.id, data.content);
            break;
          case "need-webp-encoder":
            this.#options.loadWebpEncoder().then(
              (module) => worker.postMessage({ type: "webp-encoder", module }),
              () => worker.postMessage({ type: "webp-encoder", module: undefined }),
            );
            break;
          case "done":
            finish(() => resolve(data.value));
            break;
          case "failed":
            fail(data.code);
        }
      };
      restartTimer();
      worker.postMessage(request);
    });
  }
}
