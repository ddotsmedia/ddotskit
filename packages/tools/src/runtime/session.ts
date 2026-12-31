import { advance, advanceItems, createJob, type Failure, type ItemEvent, type Job } from "@ddotskit/engine";
import { WorkerClient, WorkerError, type ClientOptions } from "./client.ts";
import { buildManifest } from "./manifest.ts";
import { planMemory, type MemoryPlan } from "./memory.ts";
import type { InspectFailure, Input, Result, WorkerFailure, Words } from "./protocol.ts";
import { accepts, typeFor } from "./types.ts";
import type { Edits, Facts, InspectOptions, Plan, PlannedOutput, PlanProblem, ReadySource, Workflow } from "./workflow.ts";

export type RefusalReason = "unsupported" | "too-many-bytes" | "too-many-pixels" | "batch-full" | InspectFailure;
export type ProblemReason = RefusalReason | PlanProblem | WorkerFailure | "wrong-password";

export interface AddedFile {
  file: File;
  /** The file's place inside a dropped folder. */
  path?: string;
}

export interface Source {
  id: string;
  file: File;
  path: string;
  type: string;
  /** A file that is read again keeps its last facts, so the screen does not go blank. */
  state: "checking" | "ready" | "refused" | "locked";
  facts?: Facts;
  refusal?: RefusalReason;
  /** Kept in memory only, and never part of a manifest or recipe. */
  password?: string;
}

export type OutputStatus = "waiting" | "running" | "checked" | "failed" | "cancelled";

export interface Problem {
  sourceId: string;
  reason: ProblemReason;
  /** The part of an archive that has the problem. */
  entry?: string;
}

export interface Snapshot<Settings> {
  sources: readonly Source[];
  settings: Settings;
  edits: Edits;
  plan: Plan;
  /** Planned outputs that the person has not deselected. */
  outputs: readonly PlannedOutput[];
  deselected: ReadonlySet<string>;
  /** Set when the selected files would expand past the limit. */
  tooLarge: boolean;
  memory: MemoryPlan;
  /** The latest run. Cleared when a change means there is new work to do. */
  job: Job | undefined;
  results: ReadonlyMap<string, Result>;
  problems: readonly Problem[];
  /** Files left out because the batch was already full. */
  leftOut: number;
  exporting: boolean;
  exportFailed: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

/** One step of the history. */
interface Choices<Settings> {
  settings: Settings;
  edits: Edits;
}

export interface SessionOptions extends ClientOptions {
  device: { cores: number; memoryGb?: number | undefined; phone: boolean };
}

export class Session<Settings> {
  readonly workflow: Workflow<Settings>;
  readonly #options: SessionOptions;
  readonly #listeners = new Set<() => void>();
  #sources: Source[] = [];
  #settings: Settings;
  #edits: Edits = {};
  #undo: Choices<Settings>[] = [];
  #redo: Choices<Settings>[] = [];
  #words: Words = {};
  #deselected = new Set<string>();
  #job: Job | undefined;
  #made = new Map<string, Result>();
  #failures = new Map<string, WorkerFailure>();
  #running: WorkerClient[] = [];
  #checker: WorkerClient | undefined;
  #checking = Promise.resolve();
  #leftOut = 0;
  #exporting = false;
  #exportFailed = false;
  #nextId = 1;
  #plan: Plan;
  #snapshot: Snapshot<Settings>;

  constructor(workflow: Workflow<Settings>, options: SessionOptions) {
    this.workflow = workflow;
    this.#options = options;
    this.#settings = workflow.defaults;
    this.#plan = workflow.plan([], this.#settings, this.#edits);
    this.#snapshot = this.#build();
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  getSnapshot = () => this.#snapshot;

  /** Resolves once every new file has been checked. */
  add(files: readonly AddedFile[]): Promise<void> {
    if (files.length === 0 || this.#isRunning()) return Promise.resolve();
    const room = Math.max(0, this.workflow.limits.maxFiles - this.#sources.length);
    this.#leftOut = Math.max(0, files.length - room);
    const added = files.slice(0, room).map(({ file, path = file.name }): Source => ({ id: `s${this.#nextId++}`, file, path, type: typeFor(file.name, file.type), state: "checking" }));
    this.#sources = [...this.#sources, ...added];
    this.#job = undefined;
    this.#replan();
    this.#checking = this.#checking.then(() => this.#check(added));
    return this.#checking;
  }

  remove(sourceIds: readonly string[]): void {
    if (this.#isRunning()) return;
    // Copies were left out because another file was kept. If that file goes, they must come back.
    const lost = new Set(this.#sources.flatMap(({ id, facts }) => (sourceIds.includes(id) && facts?.fingerprint ? [facts.fingerprint] : [])));
    if (lost.size > 0) this.#deselected = new Set([...this.#deselected].filter((id) => !this.#sources.some((source) => source.id === id && lost.has(source.facts?.fingerprint ?? ""))));
    this.#sources = this.#sources.filter((source) => !sourceIds.includes(source.id));
    this.#leftOut = 0;
    const hadJob = this.#job !== undefined;
    this.#replan();
    // Leaving out a failed file does not undo the work that finished.
    this.#job = hadJob ? this.#finishedJob() : undefined;
    this.#publish();
  }

  /** Puts another file in the place of one, for example after its text was corrected. */
  replace(sourceId: string, file: File): Promise<void> {
    const old = this.#sources.find(({ id }) => id === sourceId);
    if (!old || this.#isRunning()) return this.#checking;
    const fresh: Source = { id: `s${this.#nextId++}`, file, path: old.path, type: typeFor(file.name, file.type), state: "checking", ...(old.facts && { facts: old.facts }) };
    this.#sources = this.#sources.map((source) => (source === old ? fresh : source));
    if (this.#edits.schema === sourceId) this.#edits = { ...this.#edits, schema: fresh.id };
    this.#job = undefined;
    return this.#checkAgain([fresh]);
  }

  /** Selects or deselects outputs, for example entries of an archive. */
  select(outputIds: readonly string[], selected: boolean): void {
    if (this.#isRunning()) return;
    this.#deselected = new Set(this.#deselected);
    for (const id of outputIds) {
      if (selected) this.#deselected.delete(id);
      else this.#deselected.add(id);
    }
    this.#job = this.#finishedJob();
    this.#publish();
  }

  change(change: Partial<Settings>): boolean {
    const next = this.workflow.settingsSchema.safeParse({ ...this.#settings, ...change });
    if (!next.success || this.#isRunning()) return false;
    this.#choose({ settings: next.data, edits: this.#edits });
    return true;
  }

  /** Changes something that belongs to the files on screen, such as the order of pages. */
  edit(edits: Edits): void {
    if (!this.#isRunning()) this.#choose({ settings: this.#settings, edits: { ...this.#edits, ...edits } });
  }

  undo(): void {
    this.#travel(this.#undo, this.#redo);
  }

  redo(): void {
    this.#travel(this.#redo, this.#undo);
  }

  /** Can be undone. */
  resetToDefaults(): void {
    if (!this.#isRunning()) this.#choose({ settings: this.workflow.defaults, edits: {} });
  }

  /** Tries a password for a protected file. The file stays locked when it is wrong. */
  unlock(sourceId: string, password: string): Promise<void> {
    const source = this.#sources.find(({ id }) => id === sourceId);
    if (source?.state !== "locked" || this.#isRunning()) return Promise.resolve();
    return this.#checkAgain([{ ...source, state: "checking", password }]);
  }

  /** Resolves once every file has been read with the present settings. */
  async settled(): Promise<void> {
    let last;
    while (last !== this.#checking) await (last = this.#checking);
  }

  /** Makes only what is missing, so running again after a failure or a cancel never repeats work. */
  async run(words: Words = {}): Promise<void> {
    this.#words = words;
    await this.settled();
    if (this.#isRunning() || this.#snapshot.tooLarge) return;
    this.#failures.clear();
    const outputs = this.#chosen();
    if (outputs.length === 0) return;
    const isDone = ({ id, task }: PlannedOutput) => !task || this.#made.has(id);
    const finished = new Map(outputs.filter(isDone).map(({ id }) => [id, [id]]));
    let job = advance(createJob(crypto.randomUUID(), outputs.map(({ id }) => id), finished), { type: "validate" });
    job = this.#job = advance(job, { type: "run" });
    this.#publish();

    // Outputs that need the same files are made together, so each file is opened once.
    const missing = new Map<string, PlannedOutput[]>();
    for (const output of outputs) {
      const key = (output.inputs ?? [output.sourceId]).join();
      if (!finished.has(output.id)) missing.set(key, [...(missing.get(key) ?? []), output]);
    }
    const queue = [...missing.values()];
    const clients = Array.from({ length: Math.min(this.#memory().workers, queue.length) }, () => this.#client());
    this.#running = clients;
    // `job.id` still names this run after a cancel, when results that arrive late must be ignored.
    const current = () => this.#job?.id === job.id && this.#job.status === "running";
    await Promise.all(
      clients.map(async (client) => {
        for (let next = queue.shift(); next && current(); next = queue.shift()) await this.#make(client, next, current);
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

  /** Packs every checked output. Outputs that are not ready are left out. */
  async export(recipeName: string): Promise<Blob | undefined> {
    if (this.#exporting) return undefined;
    const ready = this.#ready();
    if (ready.length === 0) return undefined;
    const { compress, manifest: withManifest } = this.workflow.archive?.(this.#settings) ?? { compress: false, manifest: true };
    const sources = new Map(this.#sources.map((source) => [source.id, source]));
    const nameOf = (id: string) => sources.get(id)?.path ?? "";
    const entries: { name: string; content: Blob; modified?: number }[] = ready.map(({ output, result }) => {
      const file = sources.get(output.sourceId)?.file;
      // An untouched file keeps its own date.
      return { name: output.name, content: result.content, ...(!output.task && file && { modified: file.lastModified }) };
    });
    if (withManifest) {
      const { name, text } = buildManifest({
        recipe: this.workflow.toRecipe(this.workflow.slug, recipeName, this.#settings),
        files: ready.map(({ output, result }) => ({ output, sourceName: nameOf(output.sourceId), result })),
        failed: this.#snapshot.problems.map(({ sourceId, reason, entry }) => ({ sourceName: nameOf(sourceId), reason, ...(entry !== undefined && { entry }) })),
        leftOut: this.#copiesLeftOut().map(({ copy, kept }) => ({ sourceName: copy.path, sameAs: kept.path })),
      });
      entries.push({ name, content: new Blob([text]) });
    }
    this.#exporting = true;
    this.#exportFailed = false;
    this.#publish();
    const client = new WorkerClient(this.#options);
    try {
      return await client.zip({ entries, modified: new Date(), compress });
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
    this.#deselected = new Set();
    this.#made.clear();
    this.#failures.clear();
    this.#undo = [];
    this.#redo = [];
    this.#edits = {};
    this.#job = undefined;
    this.#leftOut = 0;
    this.#exportFailed = false;
    this.#replan();
  }

  async #check(added: Source[]): Promise<void> {
    const client = (this.#checker = this.#client());
    let shown = performance.now();
    for (const { id } of added) {
      const find = () => this.#sources.find((source) => source.id === id);
      // Settings can change while a file is read. Then it is read again.
      for (let source = find(), options; source?.state === "checking"; source = find()) {
        options = this.#inspectOptions(id);
        const result = await this.#inspect(client, source, options);
        if (JSON.stringify(options) !== JSON.stringify(this.#inspectOptions(id))) continue;
        this.#sources = this.#sources.map((source) => (source.id === id ? { ...source, ...result } : source));
      }
      // Planning a thousand files again after each one would take longer than checking them.
      if (performance.now() - shown < 50) continue;
      this.#replan();
      shown = performance.now();
    }
    this.#replan();
    client.stop();
    if (this.#checker === client) this.#checker = undefined;
  }

  #client = () => new WorkerClient(this.#options, this.workflow.worker);
  #inspectOptions = (sourceId: string) => this.workflow.inspectOptions?.(this.#settings, this.#edits, sourceId);

  #checkAgain(changed: readonly Source[]): Promise<void> {
    if (changed.length === 0) return this.#checking;
    const next = new Map(changed.map((source) => [source.id, source]));
    this.#sources = this.#sources.map((source) => next.get(source.id) ?? source);
    this.#replan();
    this.#checking = this.#checking.then(() => this.#check([...changed]));
    return this.#checking;
  }

  async #inspect(client: WorkerClient, { file, type, password }: Source, options: InspectOptions | undefined): Promise<Partial<Source>> {
    const { inspection, limits, acceptedTypes } = this.workflow;
    const refuse = (refusal: RefusalReason) => ({ state: "refused", refusal }) as const;
    // A wrong extension is common, so a picture's own header decides.
    if (!accepts(acceptedTypes, type) && inspection !== "image") return refuse("unsupported");
    if (file.size > limits.maxBytesPerFile) return refuse(accepts(acceptedTypes, type) ? "too-many-bytes" : "unsupported");
    const used = this.#sources.reduce((sum, source) => sum + (source.state === "ready" ? source.file.size : 0), 0);
    if (limits.maxTotalBytes !== undefined && used + file.size > limits.maxTotalBytes) return refuse("batch-full");
    if (inspection === "none") return { state: "ready", facts: {} };
    const facts = await client.inspect({ input: toInput({ file, password }), inspection, limits, ...(options && { options }) }).catch(() => "damaged" as const);
    if (facts === "locked") return { state: "locked" };
    if (typeof facts === "string") return refuse(facts === "damaged" && !accepts(acceptedTypes, type) ? "unsupported" : facts);
    if (facts.image && limits.maxPixelsPerFile !== undefined && facts.image.width * facts.image.height > limits.maxPixelsPerFile) return refuse("too-many-pixels");
    return { state: "ready", facts, ...(facts.image && { type: facts.image.type }) };
  }

  async #make(client: WorkerClient, missing: PlannedOutput[], current: () => boolean): Promise<void> {
    const pending = new Set(missing.map(({ id }) => id));
    const { sourceId, inputs = [sourceId] } = missing[0]!;
    this.#job = advanceItems(this.#job!, missing.map(({ id }) => ({ type: "item-started", itemId: id })));
    this.#publish();
    // An archive can deliver thousands of files at once, so results are shown in groups.
    let events: ItemEvent[] = [];
    let shown = performance.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      clearTimeout(timer);
      timer = undefined;
      if (events.length === 0 || !current()) return;
      this.#job = advanceItems(this.#job!, events);
      events = [];
      shown = performance.now();
      this.#publish();
    };
    const settle = (itemId: string, result: Result | WorkerFailure) => {
      if (!current() || !pending.delete(itemId)) return;
      if (typeof result === "string") {
        this.#failures.set(itemId, result);
        events.push({ type: "item-failed", failure: describe(result, itemId, this.workflow.slug) });
      } else {
        this.#made.set(itemId, result);
        events.push({ type: "item-checked", itemId, artifactIds: [itemId] });
      }
      if (performance.now() - shown > 30) show();
      else timer ??= setTimeout(show, 30);
    };
    try {
      await client.make({ inputs: inputs.map((id) => toInput(this.#sources.find((source) => source.id === id)!)), limits: this.workflow.limits, words: this.#words, tasks: missing.map(({ id, task }) => ({ id, task: task! })) }, settle);
    } catch (error) {
      const code = error instanceof WorkerError ? error.code : "process";
      for (const itemId of pending) settle(itemId, code);
    }
    show();
  }

  #isRunning = () => this.#job?.status === "running";

  #choose(next: Choices<Settings>): void {
    const now = { settings: this.#settings, edits: this.#edits };
    if (JSON.stringify(next) === JSON.stringify(now)) return;
    this.#undo = [...this.#undo.slice(-99), now];
    this.#redo = [];
    this.#apply(next);
  }

  #travel(from: Choices<Settings>[], to: Choices<Settings>[]): void {
    if (from.length === 0 || this.#isRunning()) return;
    to.push({ settings: this.#settings, edits: this.#edits });
    this.#apply(from.pop()!);
  }

  #apply({ settings, edits }: Choices<Settings>): void {
    const before = new Map(this.#sources.map(({ id }) => [id, JSON.stringify(this.#inspectOptions(id))]));
    this.#settings = settings;
    this.#edits = edits;
    this.#failures.clear();
    const stale = this.#sources.filter(({ id, state }) => (state === "ready" || state === "refused") && before.get(id) !== JSON.stringify(this.#inspectOptions(id)));
    void this.#checkAgain(stale.map(({ id, file, path, type, facts }) => ({ id, file, path, type, state: "checking" as const, ...(facts && { facts }) })));
    this.#replan();
    this.#job = this.#finishedJob();
    this.#publish();
  }

  /** A change that needs no new work, such as a new file name pattern, keeps the results on screen. */
  #finishedJob(): Job | undefined {
    const outputs = this.#chosen();
    if (!outputs.some(({ task }) => task) || !outputs.every(({ id, task }) => !task || this.#made.has(id))) return undefined;
    const job = createJob(crypto.randomUUID(), outputs.map(({ id }) => id), new Map(outputs.map(({ id }) => [id, [id]])));
    return advance(advance(job, { type: "validate" }), { type: "run" });
  }

  #chosen = () => (this.#deselected.size === 0 ? this.#plan.outputs : this.#plan.outputs.filter(({ id }) => !this.#deselected.has(id)));

  #copiesLeftOut(): { copy: Source; kept: Source }[] {
    const isKept = ({ id }: Source) => !this.#deselected.has(id);
    return this.#sources.flatMap((copy) => {
      const print = copy.facts?.fingerprint;
      const kept = print !== undefined && !isKept(copy) && this.#sources.find((source) => isKept(source) && source.facts?.fingerprint === print);
      return kept ? [{ copy, kept }] : [];
    });
  }

  #ready() {
    const { outputs, results } = this.#snapshot;
    return outputs.flatMap((output) => {
      const result = results.get(output.id);
      return result ? [{ output, result }] : [];
    });
  }

  #replan(): void {
    const ready = this.#sources.flatMap(({ id, path, type, file, state, facts }): ReadySource[] =>
      state === "ready" ? [{ id, path, type, bytes: file.size, modified: file.lastModified, ...facts }] : [],
    );
    this.#plan = this.workflow.plan(ready, this.#settings, this.#edits);
    const planned = new Set(this.#plan.outputs.map(({ id }) => id));
    for (const kept of [this.#made, this.#failures]) for (const id of kept.keys()) if (!planned.has(id)) kept.delete(id);
    this.#publish();
  }

  #memory = () => planMemory(this.#sources.flatMap(({ facts }) => (facts?.image ? [facts.image.width * facts.image.height] : [])), this.#options.device);

  #problems(): Problem[] {
    const planned = new Map(this.#plan.outputs.map((output) => [output.id, output]));
    const failed = [...this.#failures].map(([id, reason]): Problem => {
      const { sourceId, name, task } = planned.get(id)!;
      return { sourceId, reason, ...(task?.kind === "entry" && { entry: name }) };
    });
    // A picture that cannot be opened is one problem, however many widths it was meant for.
    const seen = new Set<string>();
    const failures = failed.filter(({ sourceId, entry }) => entry !== undefined || (!seen.has(sourceId) && seen.add(sourceId)));
    const refused = this.#sources.flatMap(({ id, refusal, state, password }): Problem[] => {
      if (state === "locked") return [{ sourceId: id, reason: password === undefined ? "locked" : "wrong-password" }];
      return refusal ? [{ sourceId: id, reason: refusal }] : [];
    });
    return [...refused, ...(this.#plan.problems ?? []), ...failures];
  }

  #build(): Snapshot<Settings> {
    const outputs = this.#chosen();
    const files = new Map(this.#sources.map(({ id, file }) => [id, file]));
    const results = new Map(this.#made);
    for (const { id, sourceId, task } of outputs) if (!task) results.set(id, { content: files.get(sourceId)! });
    const { maxExpandedBytes } = this.workflow.limits;
    return {
      sources: this.#sources,
      settings: this.#settings,
      edits: this.#edits,
      plan: this.#plan,
      outputs,
      deselected: this.#deselected,
      tooLarge: maxExpandedBytes !== undefined && outputs.reduce((sum, { bytes = 0 }) => sum + bytes, 0) > maxExpandedBytes,
      memory: this.#memory(),
      job: this.#job,
      results,
      problems: this.#problems(),
      leftOut: this.#leftOut,
      exporting: this.#exporting,
      exportFailed: this.#exportFailed,
      canUndo: this.#undo.length > 0,
      canRedo: this.#redo.length > 0,
    };
  }

  #publish(): void {
    this.#snapshot = this.#build();
    for (const listener of this.#listeners) listener();
  }
}

const toInput = ({ file, password }: { file: File; password?: string | undefined }): Input => ({ file, ...(password !== undefined && { password }) });

function describe(code: WorkerFailure, itemId: string, stepId: string): Failure {
  const isLimit = code === "long-text" || code === "too-many-cells";
  return { code: isLimit ? "limit" : code, stepId, itemId, recovery: code === "decode" ? "choose-another-file" : "retry", reasonKey: `problems.${code}` };
}

export function outputStatus({ job, results }: Pick<Snapshot<unknown>, "job" | "results">, id: string): OutputStatus {
  return results.has(id) ? "checked" : (job?.items[id]?.status ?? "waiting");
}
