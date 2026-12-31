import { numberPlaces, pageNumberText, paperSizes, type PageNumbers } from "@ddotskit/codecs/pages";
import { uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { imageLimits, imageTypes } from "../image/shared.ts";
import { defineTool, type Edits, type PlannedOutput, type ReadySource } from "../runtime/workflow.ts";
import { pdfManifest, pdfName, pdfOutput } from "./shared.ts";

/** The whole document, with something added to it. */
function wholePdf(name: string, { id, pdf }: ReadySource, extras: { numbers?: PageNumbers; password?: string }): PlannedOutput {
  const output = pdfOutput(name, pdf!.pages.map((_, page) => ({ source: id, page, turn: 0 })));
  return { ...output, id: `${output.id}:${JSON.stringify(extras)}`, task: { ...(output.task as Extract<PlannedOutput["task"], { kind: "pdf" }>), ...extras } };
}

const paperSchema = z.strictObject({ paper: z.enum(["fit", ...(Object.keys(paperSizes) as (keyof typeof paperSizes)[])]), margin: z.number().int().min(0).max(50) });
export type PicturesToPdfSettings = z.infer<typeof paperSchema>;

/** Files in the person's order. Files that were added after the last change follow at the end. */
export function inOrder<S extends { id: string }>(sources: readonly S[], { order = [] }: Edits): S[] {
  const placed = order.flatMap((id) => sources.find((source) => source.id === id) ?? []);
  return [...placed, ...sources.filter(({ id }) => !order.includes(id))];
}

export const picturesToPdfTool = defineTool<PicturesToPdfSettings>({
  ...pdfManifest,
  id: "P05",
  slug: "images-to-pdf",
  acceptedTypes: [...imageTypes],
  limits: { ...imageLimits, maxFiles: 100, maxTotalBytes: 300_000_000 },
  inspection: "image",
  capabilities: ["preview", "undo"],
  settingsSchema: paperSchema,
  defaults: { paper: "a4", margin: 10 },
  plan(sources, layout, edits) {
    const pictures = inOrder(sources, edits);
    if (pictures.length === 0) return { outputs: [] };
    const inputs = pictures.map(({ id }) => id);
    const name = pictures.length === 1 ? pdfName(pictures[0]!.path) : "pictures.pdf";
    return { outputs: [{ id: `${inputs.join("+")}:${JSON.stringify(layout)}`, sourceId: inputs[0]!, inputs, name, type: "application/pdf", task: { kind: "pictures", layout } }] };
  },
});

const numbersSchema = z.strictObject({
  place: z.enum(numberPlaces),
  style: z.enum(["plain", "total", "dashes"]),
  size: z.number().int().min(6).max(36),
  firstPage: z.number().int().min(1).max(1000),
  start: z.number().int().min(0).max(100_000),
});
export type PageNumbersSettings = z.infer<typeof numbersSchema>;
export { numberPlaces, pageNumberText } from "@ddotskit/codecs/pages";

export const pageNumbersTool = defineTool<PageNumbersSettings>({
  ...pdfManifest,
  id: "P06",
  slug: "number-pdf-pages",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: numbersSchema,
  defaults: { place: "s", style: "plain", size: 11, firstPage: 1, start: 1 },
  plan(sources, numbers) {
    const reaching = sources.filter(({ pdf }) => pageNumberText(pdf!.pages.length - 1, pdf!.pages.length, numbers) !== undefined);
    const names = uniqueFileNames(reaching.map(({ path }) => pdfName(path, "-numbered")));
    return {
      outputs: reaching.map((source, at) => wholePdf(names[at]!, source, { numbers })),
      problems: sources.filter((source) => !reaching.includes(source)).map(({ id }) => ({ sourceId: id, reason: "no-such-page" as const })),
    };
  },
});

const nothing = z.strictObject({});

/** Longer passwords are cut by the PDF format, so they are refused instead. */
export const mostPasswordBytes = 127;
export const passwordFits = (password: string) => new TextEncoder().encode(password.normalize("NFKC")).length <= mostPasswordBytes;

export const protectPdfTool = defineTool<z.infer<typeof nothing>>({
  ...pdfManifest,
  id: "P07",
  slug: "protect-pdf",
  capabilities: ["batch"],
  settingsSchema: nothing,
  defaults: {},
  /** The password belongs to the files on screen. A recipe never carries it. */
  plan(sources, _, { password }) {
    if (!password || !passwordFits(password)) return { outputs: [] };
    const names = uniqueFileNames(sources.map(({ path }) => pdfName(path, "-protected")));
    return { outputs: sources.map((source, at) => wholePdf(names[at]!, source, { password })) };
  },
});

export const unlockPdfTool = defineTool<z.infer<typeof nothing>>({
  ...pdfManifest,
  id: "P08",
  slug: "remove-pdf-password",
  capabilities: ["batch"],
  settingsSchema: nothing,
  defaults: {},
  plan(sources) {
    const secured = sources.filter(({ pdf }) => pdf!.secured);
    const names = uniqueFileNames(secured.map(({ path }) => pdfName(path, "-unlocked")));
    return { outputs: secured.map((source, at) => wholePdf(names[at]!, source, {})), problems: sources.filter((source) => !secured.includes(source)).map(({ id }) => ({ sourceId: id, reason: "not-protected" as const })) };
  },
});
