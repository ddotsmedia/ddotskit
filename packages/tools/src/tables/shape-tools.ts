import { baseName, uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool, type ReadySource } from "../runtime/workflow.ts";
import { auto, columnsOf, csvTypes, emptyFiles, hasRows, limits, longColumnList, output, reading, readWith, sheetOf, tableManifest, xlsx } from "./shared.ts";
import type { TableTask } from "./task.ts";

export { groupRows, joinedColumns, joinTables, pickColumns } from "./shape.ts";

const formats = { format: z.enum(["xlsx", "csv"]), numbers: z.boolean() };
const usual = { ...auto, header: true, format: "xlsx", numbers: true } as const;
const common = { ...tableManifest, acceptedTypes: [...csvTypes, xlsx], outputTypes: [xlsx, "text/csv"], capabilities: ["batch" as const, "preview" as const, "undo" as const] };
const typeOf = (format: "xlsx" | "csv") => (format === "xlsx" ? xlsx : "text/csv");

const joinSchema = z.strictObject({ ...reading, header: z.boolean(), ...formats, origin: z.boolean() });
export type JoinSettings = z.infer<typeof joinSchema>;

export const joinTablesTool = defineTool<JoinSettings>({
  ...common,
  id: "T05",
  slug: "join-tables",
  settingsSchema: joinSchema,
  defaults: { ...usual, origin: false },
  inspectOptions: (settings) => ({ read: readWith(settings) }),
  plan(sources, settings, edits) {
    const full = sources.filter(hasRows);
    const [first] = full;
    if (!first) return { outputs: [], problems: emptyFiles(sources) };
    const { header, numbers, origin, format } = settings;
    const task: TableTask = { kind: "table", make: "joined", read: readWith(settings, edits.sheets?.[first.id]), others: full.slice(1).map(({ id }) => readWith(settings, edits.sheets?.[id])), names: full.map(({ path }) => path), header, numbers, origin, format };
    const inputs = full.map(({ id }) => id);
    return { outputs: [{ ...output(first, `joined.${format}`, typeOf(format), task), id: `${inputs.join("+")}:${JSON.stringify(task)}`, inputs }], problems: emptyFiles(sources) };
  },
});

export const mostGroups = 200;
const splitSchema = z.strictObject({ ...reading, header: z.boolean(), ...formats, column: z.string().max(200), into: z.enum(["files", "sheets"]) }).refine(({ into, format }) => into === "files" || format === "xlsx", "Only a workbook has sheets");
export type SplitTableSettings = z.infer<typeof splitSchema>;

export const splitTableTool = defineTool<SplitTableSettings>({
  ...common,
  limits: { ...limits, maxFiles: 5 },
  id: "T06",
  slug: "split-table",
  settingsSchema: splitSchema,
  /** The first column when no column is named. */
  defaults: { ...usual, column: "", into: "files" },
  inspectOptions: (settings, { sheets }, id) => ({ read: readWith(settings, sheets?.[id]), groups: { column: settings.column, header: settings.header } }),
  plan(sources, settings, { sheets }) {
    const { header, column, numbers, format, into } = settings;
    const full = sources.filter((source) => hasRows(source) && source.table!.groups);
    const missing = full.filter(({ table }) => table!.groups!.missing);
    const crowded = full.filter(({ table }) => table!.groups!.values.length > mostGroups);
    const usable = full.filter((source) => !missing.includes(source) && !crowded.includes(source));
    const drafts = usable.flatMap((source): { source: ReadySource; name: string; task: TableTask }[] => {
      const task = { kind: "table" as const, read: readWith(settings, sheets?.[source.id]), column, header, numbers };
      const base = baseName(source.path);
      if (into === "sheets") return [{ source, name: `${base}-split.xlsx`, task: { ...task, make: "sheets" as const } }];
      return source.table!.groups!.values.map(({ value }) => ({ source, name: `${base}-${value.replace(/[/\\]/g, " ") || "empty"}.${format}`, task: { ...task, make: "part" as const, value, format } }));
    });
    const names = uniqueFileNames(drafts.map(({ name }) => `${baseName(name)}${name.slice(name.lastIndexOf("."))}`));
    return {
      outputs: drafts.map(({ source, task }, at) => output(source, names[at]!, typeOf(into === "sheets" ? "xlsx" : format), task)),
      problems: [...emptyFiles(sources), ...missing.map(({ id }) => ({ sourceId: id, reason: "missing-columns" as const })), ...crowded.map(({ id }) => ({ sourceId: id, reason: "too-many-values" as const }))],
    };
  },
});

const chooseSchema = z.strictObject({ ...reading, header: z.boolean(), ...formats, columns: longColumnList });
export type ChooseColumnsSettings = z.infer<typeof chooseSchema>;

export const chooseColumnsTool = defineTool<ChooseColumnsSettings>({
  ...common,
  id: "T07",
  slug: "choose-columns",
  settingsSchema: chooseSchema,
  /** Every column when none is named. */
  defaults: { ...usual, columns: [] },
  inspectOptions: (settings) => ({ read: readWith(settings) }),
  plan(sources, settings, edits) {
    const { header, columns, numbers, format } = settings;
    const full = sources.filter(hasRows);
    const usable = full.filter((source) => {
      const names = columnsOf(sheetOf(source, edits), header);
      return columns.every((name) => names.includes(name));
    });
    const names = uniqueFileNames(usable.map(({ path }) => `${baseName(path)}-columns.${format}`));
    return {
      outputs: usable.map((source, at) => output(source, names[at]!, typeOf(format), { kind: "table", make: "columns", read: readWith(settings, edits.sheets?.[source.id]), columns, header, numbers, format })),
      problems: [...emptyFiles(sources), ...full.filter((source) => !usable.includes(source)).map(({ id }) => ({ sourceId: id, reason: "missing-columns" as const }))],
    };
  },
});
