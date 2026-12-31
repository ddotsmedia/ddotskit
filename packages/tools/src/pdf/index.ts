import { uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool, type PlannedOutput, type ReadySource } from "../runtime/workflow.ts";
import { boardPages, pdfManifest, pdfName, pdfOutput } from "./shared.ts";
import { readRanges, type PageRange } from "./ranges.ts";

export { boardPages, movePages } from "./shared.ts";
export * from "./change.ts";

/** Which pages go where is a choice about files on screen, so these tools have nothing to set. */
const nothing = z.strictObject({});
type Nothing = z.infer<typeof nothing>;

export const mergePdfTool = defineTool<Nothing>({
  ...pdfManifest,
  id: "P01",
  slug: "merge-pdf",
  capabilities: ["preview", "undo"],
  settingsSchema: nothing,
  defaults: {},
  plan(sources, _, { board }) {
    const pages = boardPages(sources, board);
    return { outputs: pages.length === 0 ? [] : [pdfOutput(sources.length === 1 ? pdfName(sources[0]!.path) : "merged.pdf", pages)] };
  },
});

/** True when the copy keeps the whole document, with its links, bookmarks and form. */
export const keepsDocument = ({ inputs, task }: PlannedOutput, pageCount: number) => inputs?.length === 1 && task?.kind === "pdf" && task.pages.length === pageCount;

const splitSchema = z.strictObject({
  by: z.enum(["page", "count", "ranges"]),
  /** Pages in each new file. */
  count: z.number().int().min(1).max(1000),
  ranges: z.string().max(400).refine((text) => readRanges(text, 1) !== undefined, "Use page numbers and ranges"),
});
export type SplitSettings = z.infer<typeof splitSchema>;

export function splitRanges(pageCount: number, { by, count, ranges }: SplitSettings): PageRange[] | "outside" {
  if (by === "ranges") return readRanges(ranges, pageCount) ?? "outside";
  const size = by === "page" ? 1 : count;
  return Array.from({ length: Math.ceil(pageCount / size) }, (_, at) => ({ from: at * size + 1, to: Math.min(pageCount, (at + 1) * size) }));
}

const digits = (page: number, pageCount: number) => String(page).padStart(String(pageCount).length, "0");

export const splitPdfTool = defineTool<SplitSettings>({
  ...pdfManifest,
  id: "P02",
  slug: "split-pdf",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: splitSchema,
  defaults: { by: "page", count: 2, ranges: "1" },
  plan(sources, settings) {
    const split = sources.map((source) => ({ source, ranges: splitRanges(source.pdf!.pages.length, settings) }));
    const parts = split.flatMap(({ source, ranges }) => (ranges === "outside" ? [] : ranges.map((range) => ({ source, ...range }))));
    const names = uniqueFileNames(
      parts.map(({ source, from, to }) => {
        const all = source.pdf!.pages.length;
        return pdfName(source.path, `-${digits(from, all)}${to > from ? `-${digits(to, all)}` : ""}`);
      }),
    );
    return {
      outputs: parts.map(({ source, from, to }, at) => {
        const output = pdfOutput(names[at]!, Array.from({ length: to - from + 1 }, (_, step) => ({ source: source.id, page: from - 1 + step, turn: 0 })));
        // The same range can be asked for twice.
        return { ...output, id: `${output.id}:${at}` };
      }),
      problems: split.flatMap(({ source, ranges }) => (ranges === "outside" ? [{ sourceId: source.id, reason: "page-range" as const }] : [])),
    };
  },
});

export const rotatePdfTool = defineTool<Nothing>({
  ...pdfManifest,
  id: "P03",
  slug: "rotate-pdf",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: nothing,
  defaults: {},
  plan(sources, _, { board }) {
    const pages = boardPages(sources, board);
    // A file with nothing turned would only be a second copy.
    const turned = sources.filter((source) => pages.some((page) => page.source === source.id && page.turn !== 0));
    const names = uniqueFileNames(turned.map(({ path }) => pdfName(path, "-rotated")));
    return { outputs: turned.map(({ id }, at) => pdfOutput(names[at]!, pages.filter(({ source }) => source === id))) };
  },
});

export const reorderPdfTool = defineTool<Nothing>({
  ...pdfManifest,
  limits: { ...pdfManifest.limits, maxFiles: 1 },
  id: "P04",
  slug: "reorder-pdf",
  capabilities: ["preview", "undo"],
  settingsSchema: nothing,
  defaults: {},
  plan([source], _, { board }) {
    const pages = source ? boardPages([source], board) : [];
    return { outputs: pages.length === 0 ? [] : [pdfOutput(pdfName((source as ReadySource).path, "-reordered"), pages)] };
  },
});
