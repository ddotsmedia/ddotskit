import { applyPattern, extensionOf, safeName, uniqueFileNames, unknownTokens } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool, type ReadySource } from "../runtime/workflow.ts";
import { filesManifest, pathOf } from "./shared.ts";

export const renameTokens = ["base", "index", "date"] as const;

const settingsSchema = z.strictObject({
  pattern: z.string().trim().min(1).max(120).refine((pattern) => unknownTokens(pattern, renameTokens).length === 0),
  find: z.string().max(100),
  replace: z.string().max(100),
  letters: z.enum(["keep", "lower", "upper"]),
  start: z.number().int().min(0).max(999_999),
  digits: z.number().int().min(1).max(6),
});
export type RenameSettings = z.infer<typeof settingsSchema>;

const twoDigits = (value: number) => String(value).padStart(2, "0");
const day = (time: number) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
};

function rename(source: ReadySource, at: number, { pattern, find, replace, letters, start, digits }: RenameSettings): string {
  const path = pathOf(source);
  const folder = path.slice(0, path.lastIndexOf("/") + 1);
  const extension = extensionOf(path);
  const own = path.slice(folder.length, path.length - extension.length);
  const base = find === "" ? own : own.replaceAll(find, replace);
  const name = applyPattern(pattern, { base, index: String(start + at).padStart(digits, "0"), date: day(source.modified) });
  const changed = letters === "lower" ? name.toLowerCase() : letters === "upper" ? name.toUpperCase() : name;
  return `${folder}${safeName(changed)}${extension}`;
}

export interface NewName {
  sourceId: string;
  from: string;
  to: string;
  /** Another file wanted the same name, so this one got a number. */
  numbered: boolean;
}

export function newNames(sources: readonly ReadySource[], settings: RenameSettings): NewName[] {
  const wanted = sources.map((source, at) => rename(source, at, settings));
  const names = uniqueFileNames(wanted);
  return sources.map((source, at) => ({ sourceId: source.id, from: source.path, to: names[at]!, numbered: names[at] !== wanted[at] }));
}

export const renameTool = defineTool<RenameSettings>({
  ...filesManifest,
  id: "F01",
  slug: "rename-files",
  capabilities: ["batch", "preview", "undo"],
  inspection: "none",
  settingsSchema,
  defaults: { pattern: "{base}-{index}", find: "", replace: "", letters: "keep", start: 1, digits: 2 },
  plan: (sources, settings) => ({ outputs: newNames(sources, settings).map(({ sourceId, to }, at) => ({ id: sourceId, sourceId, name: to, type: sources[at]!.type })) }),
});
