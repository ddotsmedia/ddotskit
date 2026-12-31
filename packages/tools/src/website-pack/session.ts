import type { ImageInfo } from "@ddotskit/codecs/probe";
import { advance, createJob, type Failure, type Job } from "@ddotskit/engine";
import { WorkerClient, WorkerError, type ClientOptions } from "./client.ts";
import { buildManifest, manifestName } from "./manifest.ts";
import { packLimits, planMemory, planPack, type MemoryPlan, type PackPlan, type PlannedOutput } from "./plan.ts";
import type { WorkerFailure } from "./protocol.ts";
import { defaultPackSettings, packSettingsSchema, type PackSettings } from "./settings.ts";

export type RefusalReason = "unsupported" | "damaged" | "too-many-bytes" | "too-many-pixels" | "too-small";
export type ProblemReason = RefusalReason | WorkerFailure;

export interface PackSource {
  id: string;
  file: File;
  state: "checking" | "ready" | "refused";
  info?: ImageInfo;
  refusal?: RefusalReason;
}

export type OutputStatus = "waiting" | "running" | "checked" | "failed" | "cancelled";

export interface PackSnapshot {
  sources: readonly PackSource[];
  settings: PackSettings;
  plan: PackPlan;
  memory: MemoryPlan;
  /** The latest run. Cleared when a change means there is new work to do. */
  job: Job | undefined;
  outputs: ReadonlyMap<string, Blob>;
  /** One entry per source, however many of its outputs failed. */
  problems: readonly { sourceId: string; reason: ProblemReason }[];
  /** Files left out because the batch was already full. */
  leftOut: number;
  exporting: boolean;
  exportFailed: boolean;
  canUndo: boolean;
}

export interface SessionOptions extends ClientOptions {
  device: { cores: number; memoryGb?: number | undefined; phone: boolean };
}

const looksLikeImage = (file: File) => /^image\/(jpeg|png|webp)$/.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);

export class PackSession {
  readonly #options: SessionOptions;
  readonly #listeners = new Set<() => void>();
  #sources: PackSource[] = [];
  #settings = defaultPackSettings;
  #undo: PackSettings[] = [];
  #job: Job | undefined;
  #outputs = new Map<string, Blob>();
  #failures = new Map<string, WorkerFailure>();
  #running: WorkerClient[] = [];
  #checker: WorkerClient | undefined;
  #checking = Promise.resolve();
  #leftOut = 0;
  #exporting = false;
  #exportFailed = false;
  #nextId = 1;
  #snapshot: PackSnapshot;

  constructor(options: SessionOptions) {
    this.#options = options;
    this.#snapshot = this.#build();
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  getSnapshot = () => this.#snapshot;

  /** Resolves once every new file has been checked. */
  add(files: readonly File[]): Promise<void> {
    if (files.length === 0 || this.#isRunning()) return Promise.resolve();
    const room = Math.max(0, packLimits.maxFiles - this.#sources.length);
    this.#leftOut = Math.max(0, files.length - room);
    const added = files.slice(0, room).map((file): PackSource => ({ id: `s${this.#nextId++}`, file, state: "checking" }));
    this.#sources = [...this.#sources, ...added];
    this.#job = undefined;
    this.#publish();
    this.#checking = this.#checking.then(() => this.#check(added));
    return this.#checking;
  }

  remove(sourceIds: readonly string[]): void {
    if (this.#isRunning()) return;
    this.#sources = this.#sources.filter((source) => !sourceIds.includes(source.id));
    for (const id of sourceIds) this.#failures.delete(id);
    this.#leftOut = 0;
    this.#dropUnplannedOutputs();
    // Leaving out a failed file does not undo the work that finished.
    this.#job = this.#job && this.#finishedJob();
    this.#publish();
  }

  change(change: Partial<PackSettings>): boolean {
    const next = packSettingsSchema.safeParse({ ...this.#settings, ...change });
    if (!next.success || this.#isRunning()) return false;
    if (JSON.stringify(next.data) === JSON.stringify(this.#settings)) return true;
    this.#undo = [...this.#undo.slice(-49), this.#settings];
    this.#apply(next.data);
    return true;
  }

  undo(): void {
    const previous = this.#undo.at(-1);
    if (!previous || this.#isRunning()) return;
    this.#undo = this.#undo.slice(0, -1);
    this.#apply(previous);
  }

  /** Makes only what is missing, so running again after a failure or a cancel never repeats work. */
  async run(): Promise<void> {
    await this.#checking;
    if (this.#isRunning()) return;
    this.#failures.clear();
    const { outputs } = this.#plan();
    if (outputs.length === 0) return;
    const finished = new Map(outputs.filter(({ id }) => this.#outputs.has(id)).map(({ id }) => [id, [id]]));
    let job = advance(createJob(crypto.randomUUID(), outputs.map(({ id }) => id), finished), { type: "validate" });
    job = this.#job = advance(job, { type: "run" });
    this.#publish();

    const queue = this.#sources.flatMap((source) => {
      const missing = outputs.filter((output) => output.sourceId === source.id && !finished.has(output.id));
      return missing.length > 0 ? [{ source, missing }] : [];
    });
    const { workers } = this.#memory();
    const clients = Array.from({ length: Math.min(workers, queue.length) }, () => new WorkerClient(this.#options));
    this.#running = clients;
    // `job.id` still names this run after a cancel, when results that arrive late must be ignored.
    const current = () => this.#job?.id === job.id && this.#job.status === "running";
    await Promise.all(
      clients.map(async (client) => {
        for (let next = queue.shift(); next && current(); next = queue.shift()) await this.#make(client, next.source, next.missing, current);
        client.stop();
      }),
    );
    if (this.#running === clients) this.#running = [];
    this.#publish();
  }

  cancel(): void {
    if (!this.#job || !this.#isRunning()) return;
    this.#job = advance(this.#job, { type: "cancel" });
    for (const client of this.#running) client.stop();
    this.#running = [];
    this.#publish();
  }

  /** Packs every checked output with its manifest. Outputs that are not ready are left out. */
  async export(recipeName: string): Promise<Blob | undefined> {
    if (this.#exporting) return undefined;
    const ready = this.#plan().outputs.flatMap((output) => {
      const content = this.#outputs.get(output.id);
      return content ? [{ output, content }] : [];
    });
    if (ready.length === 0) return undefined;
    const sourceName = (id: string) => this.#sources.find((source) => source.id === id)?.file.name ?? "";
    const manifest = buildManifest({
      recipeName,
      settings: this.#settings,
      files: ready.map(({ output, content }) => ({ output, sourceName: sourceName(output.sourceId), bytes: content.size })),
      failed: this.#snapshot.problems.map(({ sourceId, reason }) => ({ sourceName: sourceName(sourceId), reason })),
    });
    this.#exporting = true;
    this.#exportFailed = false;
    this.#publish();
    const client = new WorkerClient(this.#options);
    try {
      return await client.zip(
        [...ready.map(({ output, content }) => ({ name: output.name, content })), { name: manifestName, content: new Blob([manifest]) }],
        new Date(),
      );
    } catch {
      this.#exportFailed = true;
      return undefined;
    } finally {
      client.stop();
      this.#exporting = false;
      this.#publish();
    }
  }

  /** Forgets every file, output and undo step. */
  clear(): void {
    this.cancel();
    this.#checker?.stop();
    this.#checker = undefined;
    this.#sources = [];
    this.#outputs.clear();
    this.#failures.clear();
    this.#undo = [];
    this.#job = undefined;
    this.#leftOut = 0;
    this.#exportFailed = false;
    this.#publish();
  }

  /** Can be undone. */
  resetToDefaults(): void {
    this.change(defaultPackSettings);
  }

  async #check(added: PackSource[]): Promise<void> {
    const client = (this.#checker = new WorkerClient(this.#options));
    for (const { id, file } of added) {
      if (!this.#sources.some((source) => source.id === id)) continue;
      const result = await this.#inspect(client, file);
      this.#sources = this.#sources.map((source) => (source.id === id ? { ...source, ...result } : source));
      this.#publish();
    }
    client.stop();
    if (this.#checker === client) this.#checker = undefined;
  }

  async #inspect(client: WorkerClient, file: File): Promise<Partial<PackSource>> {
    const refuse = (refusal: RefusalReason) => ({ state: "refused", refusal }) as const;
    if (file.size > packLimits.maxBytesPerFile) return refuse(looksLikeImage(file) ? "too-many-bytes" : "unsupported");
    const info = await client.probe(file).catch(() => undefined);
    if (!info) return refuse(looksLikeImage(file) ? "damaged" : "unsupported");
    if (info.width * info.height > packLimits.maxPixelsPerFile) return refuse("too-many-pixels");
    return { state: "ready", info };
  }

  async #make(client: WorkerClient, source: PackSource, missing: PlannedOutput[], current: () => boolean): Promise<void> {
    const { format, quality } = this.#settings;
    const pending = new Set(missing.map(({ id }) => id));
    for (const itemId of pending) this.#job = advance(this.#job!, { type: "item-started", itemId });
    this.#publish();
    try {
      await client.make({ file: source.file, format, quality, outputs: missing.map(({ id, width, height }) => ({ id, width, height })) }, (itemId, content) => {
        if (!current() || !pending.delete(itemId)) return;
        this.#outputs.set(itemId, content);
        this.#job = advance(this.#job!, { type: "item-checked", itemId, artifactIds: [itemId] });
        this.#publish();
      });
    } catch (error) {
      if (!current()) return;
      const code = error instanceof WorkerError ? error.code : "process";
      this.#failures.set(source.id, code);
      for (const itemId of pending) this.#job = advance(this.#job!, { type: "item-failed", failure: describe(code, itemId) });
      this.#publish();
    }
  }

  #isRunning = () => this.#job?.status === "running";

  #apply(settings: PackSettings): void {
    this.#settings = settings;
    this.#failures.clear();
    this.#dropUnplannedOutputs();
    this.#job = this.#finishedJob();
    this.#publish();
  }

  /** A change that needs no new work, such as a new file name pattern, keeps the results on screen. */
  #finishedJob(): Job | undefined {
    const { outputs } = this.#plan();
    if (outputs.length === 0 || !outputs.every(({ id }) => this.#outputs.has(id))) return undefined;
    const job = createJob(crypto.randomUUID(), outputs.map(({ id }) => id), new Map(outputs.map(({ id }) => [id, [id]])));
    return advance(advance(job, { type: "validate" }), { type: "run" });
  }

  #dropUnplannedOutputs(): void {
    const planned = new Set(this.#plan().outputs.map(({ id }) => id));
    for (const id of this.#outputs.keys()) if (!planned.has(id)) this.#outputs.delete(id);
  }

  #ready = () => this.#sources.flatMap(({ id, file, info }) => (info ? [{ id, fileName: file.name, info }] : []));
  #plan = () => planPack(this.#ready(), this.#settings);
  #memory = () => planMemory(this.#ready().map(({ info }) => info.width * info.height), this.#options.device);

  #build(): PackSnapshot {
    const plan = this.#plan();
    const problems = this.#sources.flatMap((source): PackSnapshot["problems"] => {
      const reason = source.refusal ?? (plan.tooSmall.includes(source.id) ? "too-small" : this.#failures.get(source.id));
      return reason ? [{ sourceId: source.id, reason }] : [];
    });
    return {
      sources: this.#sources,
      settings: this.#settings,
      plan,
      memory: this.#memory(),
      job: this.#job,
      outputs: new Map(this.#outputs),
      problems,
      leftOut: this.#leftOut,
      exporting: this.#exporting,
      exportFailed: this.#exportFailed,
      canUndo: this.#undo.length > 0,
    };
  }

  #publish(): void {
    this.#snapshot = this.#build();
    for (const listener of this.#listeners) listener();
  }
}

function describe(code: WorkerFailure, itemId: string): Failure {
  return {
    code,
    stepId: code === "decode" ? "I01" : "I03",
    itemId,
    recovery: code === "decode" ? "choose-another-file" : "retry",
    reasonKey: `problems.${code}`,
  };
}

export function outputStatus({ job, outputs }: PackSnapshot, id: string): OutputStatus {
  return outputs.has(id) ? "checked" : (job?.items[id]?.status ?? "waiting");
}
