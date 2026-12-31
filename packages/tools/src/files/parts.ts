import { uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool, type Plan, type PlannedOutput, type ReadySource } from "../runtime/workflow.ts";
import { typeFor } from "../runtime/types.ts";
import { filesManifest, pathOf } from "./shared.ts";

export const splitRange = { min: 1, max: 9999 } as const;
export const sizeUnits = { KB: 1000, MB: 1_000_000 } as const;
const mostParts = 999;

const splitSchema = z.strictObject({ size: z.number().int().min(splitRange.min).max(splitRange.max), unit: z.enum(["KB", "MB"]) });
export type SplitFileSettings = z.infer<typeof splitSchema>;

/** The endings that 7-Zip and others use too, so the parts can be joined without this website. */
export const partNames = (name: string, count: number) => Array.from({ length: count }, (_, at) => `${name}.${String(at + 1).padStart(3, "0")}`);

export const splitFileTool = defineTool<SplitFileSettings>({
  ...filesManifest,
  id: "F06",
  slug: "split-file",
  outputTypes: ["application/octet-stream"],
  capabilities: ["batch", "preview", "undo"],
  inspection: "none",
  settingsSchema: splitSchema,
  defaults: { size: 20, unit: "MB" },
  plan(sources, settings) {
    const size = settings.size * sizeUnits[settings.unit];
    const problems: NonNullable<Plan["problems"]> = [];
    const wanted = sources.filter(({ id, bytes }) => {
      const tooMany = bytes > size * mostParts;
      if (tooMany) problems.push({ sourceId: id, reason: "too-many-parts" });
      return bytes > size && !tooMany;
    });
    const names = uniqueFileNames(wanted.map(pathOf));
    const outputs = wanted.flatMap(({ id, bytes }, which) =>
      partNames(names[which]!, Math.ceil(bytes / size)).map((name, at): PlannedOutput => {
        const [from, to] = [at * size, Math.min(bytes, (at + 1) * size)];
        return { id: `${id}:${from}-${to}`, sourceId: id, name, type: "application/octet-stream", bytes: to - from, task: { kind: "part", from, to } };
      }),
    );
    return { outputs, problems };
  },
});

export interface PartGroup {
  /** The name of the whole file. */
  name: string;
  parts: ReadySource[];
  /** Numbers that are not there, or that are there twice. */
  missing: number[];
  repeated: number[];
}

/** Sorts the parts of each file by their number, whatever order they were added in. */
export function groupParts(sources: readonly ReadySource[]): { groups: PartGroup[]; others: ReadySource[] } {
  const found = new Map<string, { source: ReadySource; number: number }[]>();
  const others: ReadySource[] = [];
  for (const source of sources) {
    const match = /^(.*[^/])\.(\d{3})$/.exec(pathOf(source));
    if (!match || match[2] === "000") {
      others.push(source);
      continue;
    }
    const part = { source, number: Number(match[2]) };
    const own = found.get(match[1]!);
    if (own) own.push(part);
    else found.set(match[1]!, [part]);
  }
  const groups = [...found].map(([name, parts]) => {
    parts.sort((first, second) => first.number - second.number);
    const numbers = new Set(parts.map(({ number }) => number));
    const last = parts.at(-1)!.number;
    return {
      name,
      parts: parts.map(({ source }) => source),
      missing: Array.from({ length: last }, (_, at) => at + 1).filter((number) => !numbers.has(number)),
      repeated: [...numbers].filter((number) => parts.filter((part) => part.number === number).length > 1),
    };
  });
  return { groups, others };
}

const joinSchema = z.strictObject({});
export type JoinFilesSettings = z.infer<typeof joinSchema>;

export const joinFilesTool = defineTool<JoinFilesSettings>({
  ...filesManifest,
  id: "F07",
  slug: "join-files",
  // Home and "Continue with" offer the tool only where there may be parts.
  acceptedTypes: ["application/octet-stream"],
  capabilities: ["batch", "preview"],
  inspection: "none",
  settingsSchema: joinSchema,
  defaults: {},
  plan(sources) {
    const { groups, others } = groupParts(sources);
    const complete = groups.filter(({ missing, repeated }) => missing.length + repeated.length === 0);
    const names = uniqueFileNames(complete.map(({ name }) => name));
    return {
      outputs: complete.map(({ parts }, at) => {
        const inputs = parts.map(({ id }) => id);
        const bytes = parts.reduce((sum, part) => sum + part.bytes, 0);
        return { id: `joined:${inputs.join("+")}`, sourceId: inputs[0]!, inputs, name: names[at]!, type: typeFor(names[at]!), bytes, task: { kind: "joined", bytes } };
      }),
      problems: [
        ...others.map(({ id }) => ({ sourceId: id, reason: "not-a-part" as const })),
        ...groups.filter((group) => !complete.includes(group)).map(({ parts }) => ({ sourceId: parts[0]!.id, reason: "missing-part" as const })),
      ],
    };
  },
});
