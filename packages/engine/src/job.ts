export type FailureCode =
  | "unsupported-input"
  | "limit"
  | "decode"
  | "process"
  | "verification"
  | "export";

export type RecoveryAction = "choose-another-file" | "use-smaller-batch" | "change-settings" | "retry";

export interface Failure {
  code: FailureCode;
  stepId: string;
  itemId: string;
  recovery: RecoveryAction;
  /** Message key. File names and contents never go in here. */
  reasonKey: string;
}

export type ItemState =
  | { status: "waiting" }
  | { status: "running" }
  | { status: "checked"; artifactIds: string[] }
  | { status: "failed"; failure: Failure }
  | { status: "cancelled" };

export type JobStatus = "queued" | "validating" | "running" | "completed" | "partial" | "cancelled" | "failed";

export interface Job {
  id: string;
  status: JobStatus;
  items: Readonly<Record<string, ItemState>>;
}

export type JobEvent =
  | { type: "validate" }
  | { type: "run" }
  | { type: "item-started"; itemId: string }
  /** Sent only after the output was reopened and matched the plan. */
  | { type: "item-checked"; itemId: string; artifactIds: string[] }
  | { type: "item-failed"; failure: Failure }
  | { type: "cancel" };

/**
 * A retry is a new job that starts with the outputs already finished, so they are never made twice.
 * `finished` maps an item to its artifacts.
 */
export function createJob(id: string, itemIds: readonly string[], finished: ReadonlyMap<string, string[]> = new Map()): Job {
  if (itemIds.length === 0) throw new Error("A job needs at least one item");
  if (new Set(itemIds).size !== itemIds.length) throw new Error("Item ids must be unique");
  const start = (item: string): ItemState => {
    const artifactIds = finished.get(item);
    return artifactIds ? { status: "checked", artifactIds } : { status: "waiting" };
  };
  return { id, status: "queued", items: Object.fromEntries(itemIds.map((item) => [item, start(item)])) };
}

export const isActive = (job: Job) => job.status === "queued" || job.status === "validating" || job.status === "running";

export function countItems(job: Job): Record<ItemState["status"], number> {
  const counts = { waiting: 0, running: 0, checked: 0, failed: 0, cancelled: 0 };
  for (const item of Object.values(job.items)) counts[item.status]++;
  return counts;
}

export function advance(job: Job, event: JobEvent): Job {
  const refuse = (): never => {
    throw new Error(`Cannot apply "${event.type}" to a ${job.status} job`);
  };
  switch (event.type) {
    case "validate":
      return job.status === "queued" ? { ...job, status: "validating" } : refuse();
    case "run":
      // Files refused during validation already count as failures.
      return job.status === "validating" ? settle({ ...job, status: "running" }) : refuse();
    case "item-started":
      if (job.status !== "running") refuse();
      return setItem(job, event.itemId, ["waiting"], { status: "running" });
    case "item-checked":
      if (job.status !== "running") refuse();
      return settle(setItem(job, event.itemId, ["running"], { status: "checked", artifactIds: event.artifactIds }));
    case "item-failed":
      if (job.status !== "validating" && job.status !== "running") refuse();
      return settle(
        setItem(job, event.failure.itemId, ["waiting", "running"], { status: "failed", failure: event.failure }),
      );
    case "cancel":
      if (!isActive(job)) refuse();
      return {
        ...job,
        status: "cancelled",
        items: mapItems(job, (item) => (item.status === "waiting" || item.status === "running" ? { status: "cancelled" } : item)),
      };
  }
}

/** Moves a running job to its final status once nothing is left to do. */
function settle(job: Job): Job {
  if (job.status !== "running") return job;
  const counts = countItems(job);
  if (counts.waiting + counts.running > 0) return job;
  if (counts.failed === 0) return { ...job, status: "completed" };
  return { ...job, status: counts.checked === 0 ? "failed" : "partial" };
}

function setItem(job: Job, itemId: string, from: ItemState["status"][], next: ItemState): Job {
  const current = Object.hasOwn(job.items, itemId) ? job.items[itemId] : undefined;
  if (!current) throw new Error(`Unknown item "${itemId}"`);
  if (!from.includes(current.status)) throw new Error(`Item "${itemId}" is ${current.status}, so it cannot become ${next.status}`);
  return { ...job, items: { ...job.items, [itemId]: next } };
}

function mapItems(job: Job, change: (item: ItemState) => ItemState): Job["items"] {
  return Object.fromEntries(Object.entries(job.items).map(([id, item]) => [id, change(item)]));
}
