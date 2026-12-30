import type { ImageInfo } from "@ddotskit/codecs/probe";
import { describe, expect, it, vi } from "vitest";
import type { WorkerLike } from "./client.ts";
import type { EncoderMessage, WorkerMessage, WorkerRequest } from "./protocol.ts";
import { outputStatus, PackSession } from "./session.ts";

/** Follows the real protocol. A file's name decides what happens to it. */
class FakeWorker implements WorkerLike {
  static made: string[] = [];
  static hold = false;
  static failures = new Set<string>();
  onmessage: WorkerLike["onmessage"] = null;
  onerror: WorkerLike["onerror"] = null;
  terminated = false;
  terminate() {
    this.terminated = true;
  }
  postMessage(request: WorkerRequest | EncoderMessage) {
    queueMicrotask(() => this.#answer(request));
  }
  #send(data: WorkerMessage) {
    if (!this.terminated) this.onmessage?.call(this as never, { data } as MessageEvent);
  }
  #answer(request: WorkerRequest | EncoderMessage) {
    if (request.type === "probe") {
      const width = Number(/\d+/.exec(request.file.name)?.[0]);
      const info: ImageInfo | undefined = width ? { type: "image/jpeg", width, height: width / 2, mayBeTransparent: false } : undefined;
      this.#send({ type: "done", value: info });
    } else if (request.type === "make") {
      if (request.file.name.startsWith("crash")) return void this.onerror?.call(this as never, {} as ErrorEvent);
      const [first, ...rest] = request.outputs;
      const send = (output: typeof first) => {
        FakeWorker.made.push(output!.id);
        this.#send({ type: "output", id: output!.id, content: new Blob(["x"]) });
      };
      send(first);
      if (FakeWorker.hold) return;
      if (FakeWorker.failures.has(request.file.name)) return this.#send({ type: "failed", code: "process" });
      rest.forEach(send);
      this.#send({ type: "done", value: undefined });
    } else if (request.type === "zip") {
      this.#send({ type: "done", value: new Blob(request.entries.map(({ name }) => `${name}\n`)) });
    }
  }
}

async function start(...names: string[]) {
  FakeWorker.made = [];
  FakeWorker.hold = false;
  FakeWorker.failures = new Set();
  const session = new PackSession({
    createWorker: () => new FakeWorker(),
    loadWebpEncoder: () => Promise.reject(new Error("unused")),
    device: { cores: 4, phone: false },
  });
  await session.add(names.map((name) => new File(["data"], name)));
  return session;
}
const statuses = (session: PackSession) => {
  const snapshot = session.getSnapshot();
  return snapshot.plan.outputs.map(({ id }) => outputStatus(snapshot, id));
};

describe("PackSession", () => {
  it("finishes valid files and names one problem for each bad file", async () => {
    const session = await start("a-2000.jpg", "b-1200.jpg", "broken.jpg", "notes.txt", "tiny-300.jpg");
    await session.run();
    const { job, problems, sources } = session.getSnapshot();
    expect(job?.status).toBe("completed");
    expect(statuses(session)).toEqual(Array(5).fill("checked"));
    expect(problems.map(({ sourceId, reason }) => [sources.find(({ id }) => id === sourceId)?.file.name, reason])).toEqual([
      ["broken.jpg", "damaged"],
      ["notes.txt", "unsupported"],
      ["tiny-300.jpg", "too-small"],
    ]);
  });

  it("retries only what failed", async () => {
    const session = await start("a-2000.jpg", "b-2000.jpg");
    FakeWorker.failures.add("b-2000.jpg");
    await session.run();
    expect(session.getSnapshot().job?.status).toBe("partial");
    expect(session.getSnapshot().problems).toHaveLength(1);
    FakeWorker.failures.clear();
    const before = FakeWorker.made.length;
    await session.run();
    expect(session.getSnapshot().job?.status).toBe("completed");
    expect(FakeWorker.made.length - before).toBe(2);
    expect(new Set(FakeWorker.made).size).toBe(6);
  });

  it("carries on after a worker crash", async () => {
    const session = await start("crash-2000.jpg", "a-2000.jpg", "b-2000.jpg", "c-2000.jpg", "d-2000.jpg");
    await session.run();
    expect(statuses(session).filter((status) => status === "failed")).toHaveLength(3);
    expect(statuses(session).filter((status) => status === "checked")).toHaveLength(12);
  });

  it("keeps finished outputs when cancelled, then makes the rest", async () => {
    const session = await start("a-2000.jpg", "b-2000.jpg", "c-2000.jpg", "d-2000.jpg");
    FakeWorker.hold = true;
    const run = session.run();
    await vi.waitFor(() => expect(session.getSnapshot().outputs.size).toBe(3));
    session.cancel();
    await run;
    expect(session.getSnapshot().job?.status).toBe("cancelled");
    expect(session.getSnapshot().problems).toEqual([]);
    expect(statuses(session).filter((status) => status === "cancelled")).toHaveLength(9);
    FakeWorker.hold = false;
    await session.run();
    expect(statuses(session)).toEqual(Array(12).fill("checked"));
    expect(new Set(FakeWorker.made).size).toBe(FakeWorker.made.length);
  });

  it("keeps results when only names change, and drops them when the pictures would", async () => {
    const session = await start("a-2000.jpg");
    await session.run();
    session.change({ pattern: "{width}-{base}" });
    expect(session.getSnapshot().job?.status).toBe("completed");
    expect(session.getSnapshot().plan.outputs[0]?.name).toBe("480-a-2000.webp");
    session.change({ quality: 50 });
    expect(session.getSnapshot()).toMatchObject({ job: undefined, canUndo: true });
    expect(session.getSnapshot().outputs.size).toBe(0);
    session.undo();
    expect(session.getSnapshot().settings).toMatchObject({ quality: 82, pattern: "{width}-{base}" });
  });

  it("refuses invalid settings and changes during a run", async () => {
    const session = await start("a-2000.jpg");
    expect(session.change({ widths: [] })).toBe(false);
    expect(session.change({ quality: 0 })).toBe(false);
    FakeWorker.hold = true;
    const run = session.run();
    await vi.waitFor(() => expect(session.getSnapshot().job?.status).toBe("running"));
    expect(session.change({ quality: 50 })).toBe(false);
    session.clear();
    await run;
    expect(session.getSnapshot()).toMatchObject({ sources: [], job: undefined });
    expect(session.getSnapshot().outputs.size).toBe(0);
  });

  it("exports the checked files with a manifest last", async () => {
    const session = await start("a-1200.jpg");
    await session.run();
    const archive = await session.export("Shop");
    expect((await archive!.text()).trim().split("\n")).toEqual(["a-1200-480.webp", "a-1200-960.webp", "manifest.json"]);
  });
});
