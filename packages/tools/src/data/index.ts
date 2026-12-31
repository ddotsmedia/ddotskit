import { delimiters } from "@ddotskit/codecs/csv";
import { drafts } from "@ddotskit/codecs/json-schema";
import { baseName, uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool, type Edits, type PlannedOutput, type ReadySource } from "../runtime/workflow.ts";
import { comparedFiles } from "../tables/index.ts";
import { arrayPolicies, type JsonTask } from "./task.ts";

export { hashText, hashTool, textHashes, type HashSettings, type TextHash } from "./hash.ts";
export { convertText, encodeTool, longestText, textCodes, type EncodeSettings, type TextCode } from "./encode.ts";
export { delimiters, type Delimiter } from "@ddotskit/codecs/csv";
export { drafts, type Draft } from "@ddotskit/codecs/json-schema";
export { arrayPolicies, type ArrayPolicy, type DiffKind, type JsonFacts } from "./task.ts";
export { comparedFiles } from "../tables/index.ts";

const json = "application/json";
/** Provisional limits, to be tuned with memory measurements on real phones. */
const fileLimits = { maxFiles: 50, maxBytesPerFile: 20_000_000, maxTotalBytes: 100_000_000 };

const jsonManifest = {
  version: 1,
  studio: "developer" as const,
  acceptedTypes: [json, "text/plain"],
  mode: "on-device" as const,
  inspection: "json" as const,
  worker: "data" as const,
};

const relaxed = z.boolean();
const isValid = ({ json }: ReadySource) => json!.error === undefined;
const invalid = (sources: readonly ReadySource[]) => sources.filter((source) => !isValid(source)).map(({ id }) => ({ sourceId: id, reason: "invalid-json" as const }));
const output = (sources: readonly [ReadySource, ...ReadySource[]], name: string, type: string, task: JsonTask): PlannedOutput => {
  const ids = sources.map(({ id }) => id);
  return { id: `${ids.join("+")}:${JSON.stringify(task)}`, sourceId: ids[0]!, name, type, task, ...(ids.length > 1 && { inputs: ids }) };
};

const formatSchema = z.strictObject({ relaxed, layout: z.enum(["2", "4", "tab", "compact"]), sortKeys: z.boolean() });
export type FormatSettings = z.infer<typeof formatSchema>;
export const indents = { 2: "  ", 4: "    ", tab: "\t", compact: "" } as const;

export const formatJsonTool = defineTool<FormatSettings>({
  ...jsonManifest,
  limits: fileLimits,
  id: "D01",
  slug: "format-json",
  outputTypes: [json],
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: formatSchema,
  defaults: { relaxed: false, layout: "2", sortKeys: false },
  inspectOptions: ({ relaxed }) => ({ json: { relaxed } }),
  plan(sources, { relaxed, layout, sortKeys }) {
    const valid = sources.filter(isValid);
    const names = uniqueFileNames(valid.map(({ path }) => `${baseName(path)}${layout === "compact" ? ".min" : ""}.json`));
    return { outputs: valid.map((source, at) => output([source], names[at]!, json, { kind: "json", make: "format", relaxed, indent: indents[layout], sortKeys })), problems: invalid(sources) };
  },
});

const validateSchema = z.strictObject({ relaxed, draft: z.enum(["auto", ...drafts]) });
export type ValidateSettings = z.infer<typeof validateSchema>;

/** The file that the person chose, or the only one that calls itself a schema. */
export function schemaOf<S extends Pick<ReadySource, "id" | "json">>(sources: readonly S[], { schema }: Edits): S | undefined {
  const likely = sources.filter(({ json }) => json?.schema?.likely);
  return sources.find(({ id }) => id === schema) ?? (likely.length === 1 ? likely[0] : undefined);
}

export const validateJsonTool = defineTool<ValidateSettings>({
  ...jsonManifest,
  limits: fileLimits,
  id: "D02",
  slug: "validate-json",
  outputTypes: ["text/csv"],
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: validateSchema,
  defaults: { relaxed: false, draft: "auto" },
  inspectOptions: ({ relaxed, draft }) => ({ json: { relaxed, schema: draft } }),
  plan(sources, { relaxed, draft }, edits) {
    const schema = schemaOf(sources, edits);
    const problems = invalid(sources);
    if (!schema || !isValid(schema)) return { outputs: [], problems };
    const problem = schema.json!.schema?.problem;
    if (problem) return { outputs: [], problems: [...problems, { sourceId: schema.id, reason: problem }] };
    const checked = sources.filter((source) => source !== schema && isValid(source));
    const names = uniqueFileNames(checked.map(({ path }) => `${baseName(path)}-check.csv`));
    return { outputs: checked.map((source, at) => output([source, schema], names[at]!, "text/csv", { kind: "json", make: "validation", relaxed, draft })), problems };
  },
});

const compareSchema = z.strictObject({ relaxed, lists: z.enum(["position", "key"]), key: z.string().min(1).max(100) });
export type CompareJsonSettings = z.infer<typeof compareSchema>;

export const compareJsonTool = defineTool<CompareJsonSettings>({
  ...jsonManifest,
  limits: { ...fileLimits, maxFiles: 2 },
  id: "D03",
  slug: "compare-json",
  outputTypes: ["text/csv"],
  capabilities: ["preview", "undo"],
  settingsSchema: compareSchema,
  defaults: { relaxed: false, lists: "position", key: "id" },
  inspectOptions: ({ relaxed }) => ({ json: { relaxed } }),
  plan(sources, { relaxed, lists, key }, edits) {
    const [first, second] = comparedFiles(sources, edits);
    const problems = invalid(sources);
    if (!first || !second || problems.length > 0) return { outputs: [], problems };
    return { outputs: [output([first, second], "json-differences.csv", "text/csv", { kind: "json", make: "difference", relaxed, rule: { key: lists === "key" ? key : null } })] };
  },
});

const tableSchema = z.strictObject({
  relaxed,
  list: z.string().max(500).nullable(),
  arrays: z.enum(arrayPolicies),
  joiner: z.string().min(1).max(5),
  delimiter: z.enum(delimiters),
  byteOrderMark: z.boolean(),
  protectFormulas: z.boolean(),
});
export type JsonToCsvSettings = z.infer<typeof tableSchema>;

export const jsonToCsvTool = defineTool<JsonToCsvSettings>({
  ...jsonManifest,
  limits: { ...fileLimits, maxCells: 1_000_000 },
  id: "D04",
  slug: "json-to-csv",
  outputTypes: ["text/csv"],
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: tableSchema,
  defaults: { relaxed: false, list: null, arrays: "rows", joiner: "; ", delimiter: ",", byteOrderMark: true, protectFormulas: true },
  inspectOptions: ({ relaxed, list, arrays, joiner }) => ({ json: { relaxed, table: { list, arrays, joiner } } }),
  plan(sources, { relaxed, list, arrays, joiner, delimiter, byteOrderMark, protectFormulas }) {
    const valid = sources.filter(isValid);
    const missing = valid.filter(({ json }) => !json!.table);
    const empty = valid.filter(({ json }) => json!.table?.total === 0);
    const full = valid.filter((source) => !missing.includes(source) && !empty.includes(source));
    const names = uniqueFileNames(full.map(({ path }) => `${baseName(path)}.csv`));
    return {
      outputs: full.map((source, at) => output([source], names[at]!, "text/csv", { kind: "json", make: "table", relaxed, rule: { list, arrays, joiner }, delimiter, byteOrderMark, protectFormulas })),
      problems: [...invalid(sources), ...missing.map(({ id }) => ({ sourceId: id, reason: "missing-list" as const })), ...empty.map(({ id }) => ({ sourceId: id, reason: "empty" as const }))],
    };
  },
});
export * from "./compare-text.ts";
export * from "./token.ts";
