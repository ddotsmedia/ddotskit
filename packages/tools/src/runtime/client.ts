import type { InspectFailure, Result, WorkerFailure, WorkerMessage, WorkerRequest } from "./protocol.ts";
import type { Facts, WorkerKind } from "./workflow.ts";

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
  createWorker: (kind: WorkerKind) => WorkerLike;
  loadWebpEncoder: () => Promise<ArrayBuffer>;
  /** A worker stopped by the system for using too much memory may never report it. */
  timeoutMs?: number;
}

/** Runs one request at a time in one worker, and replaces the worker after a crash. */
export class WorkerClient {
  readonly #options: ClientOptions;
  readonly #kind: WorkerKind;
  #worker: WorkerLike | undefined;
  #abort: (() => void) | undefined;

  constructor(options: ClientOptions, kind: WorkerKind = "files") {
    this.#options = options;
    this.#kind = kind;
  }

  inspect(request: Omit<Extract<WorkerRequest, { type: "inspect" }>, "type">): Promise<Facts | InspectFailure> {
    return this.#call({ type: "inspect", ...request }) as Promise<Facts | InspectFailure>;
  }

  async make(request: Omit<Extract<WorkerRequest, { type: "make" }>, "type">, onOutput: (id: string, result: Result | WorkerFailure) => void): Promise<void> {
    await this.#call({ type: "make", ...request }, onOutput);
  }

  zip(request: Omit<Extract<WorkerRequest, { type: "zip" }>, "type">): Promise<Blob> {
    return this.#call({ type: "zip", ...request }) as Promise<Blob>;
  }

  /** Stops at once, even in the middle of encoding, and frees the worker's memory. */
  stop(): void {
    this.#worker?.terminate();
    this.#worker = undefined;
    this.#abort?.();
  }

  #call(request: WorkerRequest, onOutput?: (id: string, result: Result | WorkerFailure) => void): Promise<unknown> {
    if (this.#abort) throw new Error("The worker is busy");
    const worker = (this.#worker ??= this.#options.createWorker(this.#kind));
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
            onOutput?.(data.id, data.result);
            break;
          case "output-failed":
            onOutput?.(data.id, data.code);
            break;
          case "need-webp-encoder":
            this.#options.loadWebpEncoder().then(
              (code) => worker.postMessage({ type: "webp-encoder", code }),
              () => worker.postMessage({ type: "webp-encoder", code: undefined }),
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
