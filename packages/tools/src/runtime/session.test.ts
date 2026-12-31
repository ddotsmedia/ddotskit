import type { ArchiveEntry } from "@ddotskit/codecs/zip";
import { describe, expect, it, vi } from "vitest";
import type { WorkerLike } from "./client.ts";
import type { EncoderMessage, WorkerMessage, WorkerRequest } from "./protocol.ts";
import { extractZipTool } from "../files/extract-zip.ts";
import { duplicatesTool } from "../files/duplicates.ts";
import { mergePdfTool } from "../pdf/index.ts";
import { csvToExcelTool } from "../tables/index.ts";
import { renameTool } from "../files/rename.ts";
import { websitePack } from "../website/index.ts";
import { outputStatus, Session } from "./session.ts";
import type { Workflow } from "./workflow.ts";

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
    if (request.type === "inspect") {
      const number = Number(/\d+/.exec(request.input.file.name)?.[0]);
      if (!number) this.#send({ type: "done", value: "damaged" });
      else if (request.inspection === "image") this.#send({ type: "done", value: { image: { type: "image/jpeg", width: number, height: number / 2, mayBeTransparent: false } } });
      else if (request.inspection === "pdf") {
        const isLocked = request.input.file.name.startsWith("locked") && request.input.password !== "right";
        this.#send({ type: "done", value: isLocked ? "locked" : { pdf: { pages: Array(number).fill({ width: 1, height: 1 }), signed: false, form: false, secured: false } } });
      } else if (request.inspection === "table") {
        const { delimiter } = request.options!.read!;
        this.#send({ type: "done", value: { table: { sheets: [{ name: "S", rows: 1, width: 1, first: ["a"], preview: [["a"]] }], delimiter: delimiter === "auto" ? "," : delimiter } } });
      } else if (request.inspection === "content") this.#send({ type: "done", value: { fingerprint: String(number) } });
      else this.#send({ type: "done", value: { entries: Array.from({ length: number }, (_, at) => entry(`file-${at}.txt`)) } });
    } else if (request.type === "make") {
      if (request.inputs[0]!.file.name.startsWith("crash")) return void this.onerror?.call(this as never, {} as ErrorEvent);
      const [first, ...rest] = request.tasks;
      const send = (output: typeof first) => {
        FakeWorker.made.push(output!.id);
        this.#send({ type: "output", id: output!.id, result: { content: new Blob(["x"]) } });
      };
      send(first);
      if (FakeWorker.hold) return;
      if (FakeWorker.failures.has(request.inputs[0]!.file.name)) return this.#send({ type: "failed", code: "process" });
      rest.forEach(send);
      this.#send({ type: "done", value: undefined });
    } else if (request.type === "zip") {
      this.#send({ type: "done", value: new Blob(request.entries.map(({ name }) => `${name}\n`)) });
    }
  }
}

const entry = (name: string) => ({ name, bytes: 100, compressedBytes: 50, crc: 0, method: 0, offset: 0, modified: 0 }) as unknown as ArchiveEntry;

async function startWith<S>(workflow: Workflow<S>, names: string[]) {
  FakeWorker.made = [];
  FakeWorker.hold = false;
  FakeWorker.failures = new Set();
  const session = new Session(workflow, {
    createWorker: () => new FakeWorker(),
    loadWebpEncoder: () => Promise.reject(new Error("unused")),
    device: { cores: 4, phone: false },
  });
  await session.add(names.map((name) => ({ file: new File(["data"], name, { lastModified: 0 }) })));
  return session;
}
const start = (...names: string[]) => startWith(websitePack, names);
const statuses = <S,>(session: Session<S>) => {
  const snapshot = session.getSnapshot();
  return snapshot.plan.outputs.map(({ id }) => outputStatus(snapshot, id));
};

describe("Session", () => {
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
    await vi.waitFor(() => expect(FakeWorker.made).toHaveLength(3));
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
    expect(session.getSnapshot().results.size).toBe(0);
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
    expect(session.getSnapshot().results.size).toBe(0);
  });

  it("exports the checked files with a manifest last", async () => {
    const session = await start("a-1200.jpg");
    await session.run();
    const archive = await session.export("Shop");
    expect((await archive!.text()).trim().split("\n")).toEqual(["a-1200-480.webp", "a-1200-960.webp", "manifest.json"]);
  });

  it("needs no run for tools that only name files, and keeps the original bytes", async () => {
    const session = await startWith(renameTool, ["a-1.txt", "b-2.txt"]);
    const { outputs, results, sources } = session.getSnapshot();
    expect(outputs.map(({ name }) => name)).toEqual(["a-1-01.txt", "b-2-02.txt"]);
    expect(results.get(outputs[0]!.id)?.content).toBe(sources[0]!.file);
    expect((await (await session.export("Names"))!.text()).trim().split("\n")).toEqual(["a-1-01.txt", "b-2-02.txt", "manifest.json"]);
  });

  it("lists copies that were left out, and brings them back when the kept file goes", async () => {
    const session = await startWith(duplicatesTool, ["a-7.txt", "b-7.txt", "c-8.txt"]);
    const [first, second] = session.getSnapshot().sources;
    session.select([second!.id], false);
    expect(session.getSnapshot().outputs.map(({ name }) => name)).toEqual(["a-7.txt", "c-8.txt"]);
    session.remove([first!.id]);
    expect(session.getSnapshot().outputs.map(({ name }) => name)).toEqual(["b-7.txt", "c-8.txt"]);
  });

  it("extracts only selected entries, and stays quick with thousands", async () => {
    const session = await startWith(extractZipTool, ["archive-2000.zip"]);
    const { outputs } = session.getSnapshot();
    expect(outputs).toHaveLength(2000);
    session.select([outputs[0]!.id], false);
    const started = performance.now();
    await session.run();
    expect(performance.now() - started).toBeLessThan(1000);
    expect(session.getSnapshot().job?.status).toBe("completed");
    expect(FakeWorker.made).toHaveLength(1999);
  });

  it("refuses files over the total and names what does not fit the batch", async () => {
    const session = await startWith({ ...renameTool, limits: { ...renameTool.limits, maxFiles: 2, maxTotalBytes: 5 } }, ["a-1.txt", "b-2.txt", "c-3.txt"]);
    expect(session.getSnapshot()).toMatchObject({ leftOut: 1, problems: [{ reason: "batch-full" }] });
  });

  it("steps back and forward through settings and edits", async () => {
    const session = await startWith(mergePdfTool, ["a-2.pdf", "b-1.pdf"]);
    const names = () => session.getSnapshot().plan.outputs.map(({ inputs }) => inputs);
    const [a, b] = session.getSnapshot().sources.map(({ id }) => id) as [string, string];
    expect(names()).toEqual([[a, b]]);
    session.edit({ board: { seen: [a, b], pages: [{ source: b, page: 0, turn: 0 }, { source: a, page: 0, turn: 0 }] } });
    expect(names()).toEqual([[b, a]]);
    session.undo();
    expect([names(), session.getSnapshot().canRedo]).toEqual([[[a, b]], true]);
    session.redo();
    expect([names(), session.getSnapshot().canRedo]).toEqual([[[b, a]], false]);
    await session.run();
    expect(session.getSnapshot().job?.status).toBe("completed");
    expect(FakeWorker.made).toHaveLength(1);
  });

  it("asks for a password, says when it is wrong, and forgets it with the file", async () => {
    const session = await startWith(mergePdfTool, ["locked-3.pdf"]);
    const { id } = session.getSnapshot().sources[0]!;
    expect(session.getSnapshot()).toMatchObject({ problems: [{ reason: "locked" }], outputs: [] });
    await session.unlock(id, "wrong");
    expect(session.getSnapshot().problems).toMatchObject([{ reason: "wrong-password" }]);
    await session.unlock(id, "right");
    expect(session.getSnapshot()).toMatchObject({ problems: [], sources: [{ state: "ready" }] });
  });

  it("reads tables again when their options change, keeping the latest", async () => {
    const session = await startWith(csvToExcelTool, ["a-1.csv"]);
    session.change({ delimiter: ";" });
    session.change({ delimiter: "|" });
    expect(session.getSnapshot().sources[0]).toMatchObject({ state: "checking", facts: { table: {} } });
    await session.settled();
    expect(session.getSnapshot().sources[0]).toMatchObject({ state: "ready", facts: { table: { delimiter: "|" } } });
    session.change({ header: false });
    expect(session.getSnapshot().sources[0]?.state).toBe("ready");
  });
});
