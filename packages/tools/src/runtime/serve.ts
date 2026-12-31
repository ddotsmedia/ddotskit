import type { EncoderMessage, InspectFailure, WorkerFailure, WorkerMessage, WorkerRequest } from "./protocol.ts";
import type { Facts } from "./workflow.ts";

export class Refusal extends Error {
  readonly code: WorkerFailure;
  constructor(code: WorkerFailure) {
    super(code);
    this.code = code;
  }
}

export const send = (message: WorkerMessage) => self.postMessage(message);

type Of<Type extends WorkerRequest["type"]> = Extract<WorkerRequest, { type: Type }>;

export interface Handlers {
  inspect(request: Of<"inspect">): Promise<Facts | InspectFailure>;
  /** Sends each output as soon as it is ready. */
  make(request: Of<"make">): Promise<void>;
  zip?(request: Of<"zip">): Promise<Blob>;
}

/** Answers one request at a time. The page never sends a second one early. */
export function serve(handlers: Handlers, onEncoder?: (message: EncoderMessage) => void): void {
  const handle = async (request: WorkerRequest): Promise<Facts | InspectFailure | Blob | undefined> => {
    switch (request.type) {
      case "inspect":
        return handlers.inspect(request);
      case "make":
        await handlers.make(request);
        return undefined;
      case "zip":
        if (!handlers.zip) throw new Refusal("export");
        return handlers.zip(request);
    }
  };
  self.onmessage = async ({ data }: MessageEvent<WorkerRequest | EncoderMessage>) => {
    if (data.type === "webp-encoder") {
      onEncoder?.(data);
      return;
    }
    try {
      send({ type: "done", value: await handle(data) });
    } catch (error) {
      // Only a code leaves the worker. Library messages can quote file contents.
      send({ type: "failed", code: error instanceof Refusal ? error.code : data.type === "zip" ? "export" : "process" });
    }
  };
}
