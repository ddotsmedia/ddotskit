import { baseName } from "@ddotskit/engine";
import type { Edits, PageRef, PlannedOutput, ReadySource } from "../runtime/workflow.ts";

/** Provisional limits, to be tuned with memory measurements on real phones. */
const limits = { maxFiles: 50, maxBytesPerFile: 100_000_000, maxTotalBytes: 300_000_000, maxPagesPerFile: 1000 };

export const pdfManifest = {
  version: 1,
  studio: "pdf" as const,
  acceptedTypes: ["application/pdf"],
  outputTypes: ["application/pdf"],
  mode: "on-device" as const,
  limits,
  inspection: "pdf" as const,
  worker: "pdf" as const,
};

type PdfSource = Pick<ReadySource, "id" | "pdf">;

/** The pages in the person's order. Files that were added after the last change follow at the end. */
export function boardPages(sources: readonly PdfSource[], board: Edits["board"]): PageRef[] {
  const open = new Set(sources.map(({ id }) => id));
  const added = sources.filter(({ id }) => !board?.seen.includes(id));
  return [...(board?.pages ?? []).filter(({ source }) => open.has(source)), ...added.flatMap(({ id, pdf }) => (pdf?.pages ?? []).map((_, page) => ({ source: id, page, turn: 0 })))];
}

/** Moves the chosen pages together one place, or in front of the page at `to`. */
export function movePages(pages: readonly PageRef[], chosen: ReadonlySet<PageRef>, to: "earlier" | "later" | number): PageRef[] {
  const moving = pages.filter((page) => chosen.has(page));
  if (moving.length === 0) return [...pages];
  const first = pages.indexOf(moving[0]!);
  const last = pages.indexOf(moving.at(-1)!);
  const target = to === "earlier" ? Math.max(0, first - 1) : to === "later" ? last + 2 : to;
  const staysBefore = pages.slice(0, target).filter((page) => !chosen.has(page));
  return [...staysBefore, ...moving, ...pages.slice(target).filter((page) => !chosen.has(page))];
}

export function pdfOutput(name: string, pages: readonly PageRef[]): PlannedOutput {
  const inputs = [...new Set(pages.map(({ source }) => source))];
  const task = { kind: "pdf" as const, pages: pages.map(({ source, page, turn }) => ({ input: inputs.indexOf(source), page, turn })) };
  return { id: `${inputs.join("+")}:${JSON.stringify(task.pages)}`, sourceId: inputs[0]!, inputs, name, type: "application/pdf", task };
}

export const pdfName = (path: string, suffix = "") => `${baseName(path)}${suffix}.pdf`;
