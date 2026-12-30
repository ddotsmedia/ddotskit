import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { advance, countItems, createJob, isActive, type Failure, type Job, type JobEvent } from "./index.ts";

const failure = (itemId: string): Failure => ({ code: "decode", stepId: "I01", itemId, recovery: "choose-another-file", reasonKey: "errors.decode" });
const play = (job: Job, ...events: JobEvent[]) => events.reduce(advance, job);
const start = (...ids: string[]) => play(createJob("job", ids), { type: "validate" }, { type: "run" });
const check = (itemId: string): JobEvent[] => [
  { type: "item-started", itemId },
  { type: "item-checked", itemId, artifactIds: [`${itemId}-out`] },
];

describe("job", () => {
  it("completes when every item is checked", () => {
    expect(play(start("a", "b"), ...check("a"), ...check("b")).status).toBe("completed");
  });

  it("is partial when some items fail, and failed when all do", () => {
    expect(play(start("a", "b"), ...check("a"), { type: "item-failed", failure: failure("b") }).status).toBe("partial");
    expect(play(start("a"), { type: "item-failed", failure: failure("a") }).status).toBe("failed");
  });

  it("ends at once when validation refuses every file", () => {
    const job = play(createJob("job", ["a"]), { type: "validate" }, { type: "item-failed", failure: failure("a") }, { type: "run" });
    expect(job.status).toBe("failed");
  });

  it("keeps finished outputs when cancelled", () => {
    const job = play(start("a", "b"), ...check("a"), { type: "item-started", itemId: "b" }, { type: "cancel" });
    expect(job.status).toBe("cancelled");
    expect(job.items.a).toEqual({ status: "checked", artifactIds: ["a-out"] });
    expect(job.items.b).toEqual({ status: "cancelled" });
  });

  it("retries failures without repeating successes", () => {
    const partial = play(start("a", "b"), ...check("a"), { type: "item-failed", failure: failure("b") });
    const retried = play(createJob("again", ["a", "b"], new Map([["a", ["a-out"]]])), { type: "validate" }, { type: "run" });
    expect(retried.items.a).toEqual(partial.items.a);
    expect(() => advance(retried, { type: "item-started", itemId: "a" })).toThrow();
    expect(play(retried, ...check("b")).status).toBe("completed");
  });

  it("refuses late results after cancelling", () => {
    const job = play(start("a"), { type: "item-started", itemId: "a" }, { type: "cancel" });
    expect(() => advance(job, { type: "item-checked", itemId: "a", artifactIds: [] })).toThrow();
  });

  it("refuses unknown, repeated and empty items", () => {
    expect(() => advance(start("a"), { type: "item-started", itemId: "toString" })).toThrow(/Unknown item/);
    expect(() => createJob("job", ["a", "a"])).toThrow();
    expect(() => createJob("job", [])).toThrow();
  });

  it("never loses an item or stays active with nothing left, whatever the event order", () => {
    const ids = ["a", "b", "c"];
    const itemId = fc.constantFrom(...ids);
    const event: fc.Arbitrary<JobEvent> = fc.oneof(
      { weight: 6, arbitrary: itemId.map((id): JobEvent => ({ type: "item-started", itemId: id })) },
      { weight: 6, arbitrary: itemId.map((id): JobEvent => ({ type: "item-checked", itemId: id, artifactIds: [] })) },
      { weight: 3, arbitrary: itemId.map((id): JobEvent => ({ type: "item-failed", failure: failure(id) })) },
      { weight: 1, arbitrary: fc.constantFrom<JobEvent>({ type: "validate" }, { type: "run" }, { type: "cancel" }) },
    );
    fc.assert(
      fc.property(fc.array(event, { maxLength: 60 }), (events) => {
        let job = start(...ids);
        for (const next of events) {
          try {
            job = advance(job, next);
          } catch {
            continue;
          }
          const counts = countItems(job);
          expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(ids.length);
          if (job.status === "running") expect(counts.waiting + counts.running).toBeGreaterThan(0);
          if (!isActive(job)) expect(counts.waiting + counts.running).toBe(0);
        }
      }),
    );
  });
});
