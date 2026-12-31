import { delimiters } from "@ddotskit/codecs/csv";
import { baseName, uniqueFileNames } from "@ddotskit/engine";
import { z } from "zod";
import { defineTool, type Edits } from "../runtime/workflow.ts";
import { usualKey } from "./match.ts";
import { auto, columnList, columnsOf, csvTypes, emptyFiles, hasRows, limits, matching, output, reading, readWith, sheetOf, tableManifest, xlsx } from "./shared.ts";
import type { TableTask } from "./task.ts";

export { delimiters, encodings, type Delimiter, type Encoding } from "@ddotskit/codecs/csv";
export { cellText, columnNames, plainNumber, type Cell } from "@ddotskit/codecs/table";
export { usualKey } from "./match.ts";
export { columnsOf, sheetOf } from "./shared.ts";
export * from "./shape-tools.ts";
export type { ComparisonFacts, SheetFacts, TableFacts } from "./task.ts";

const csvToExcelSchema = z.strictObject({ ...reading, header: z.boolean(), numbers: z.boolean() });
export type CsvToExcelSettings = z.infer<typeof csvToExcelSchema>;

export const csvToExcelTool = defineTool<CsvToExcelSettings>({
  ...tableManifest,
  id: "T01",
  slug: "csv-to-excel",
  acceptedTypes: csvTypes,
  outputTypes: [xlsx],
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: csvToExcelSchema,
  defaults: { ...auto, header: true, numbers: true },
  inspectOptions: (settings) => ({ read: readWith(settings) }),
  plan(sources, settings) {
    const full = sources.filter(hasRows);
    const names = uniqueFileNames(full.map(({ path }) => `${baseName(path)}.xlsx`));
    const { header, numbers } = settings;
    return { outputs: full.map((source, at) => output(source, names[at]!, xlsx, { kind: "table", make: "workbook", read: readWith(settings), header, numbers })), problems: emptyFiles(sources) };
  },
});

const excelToCsvSchema = z.strictObject({ delimiter: z.enum(delimiters), byteOrderMark: z.boolean(), protectFormulas: z.boolean() });
export type ExcelToCsvSettings = z.infer<typeof excelToCsvSchema>;

export const excelToCsvTool = defineTool<ExcelToCsvSettings>({
  ...tableManifest,
  id: "T02",
  slug: "excel-to-csv",
  acceptedTypes: [xlsx],
  outputTypes: ["text/csv"],
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: excelToCsvSchema,
  defaults: { delimiter: ",", byteOrderMark: true, protectFormulas: true },
  /** One file for each sheet. The person deselects the sheets they do not need. */
  plan(sources, csv) {
    const sheets = sources.flatMap((source) => source.table!.sheets.filter(({ rows }) => rows > 0).map(({ name }) => ({ source, sheet: name })));
    const names = uniqueFileNames(sheets.map(({ source, sheet }) => `${baseName(source.path)}${source.table!.sheets.length > 1 ? `-${sheet.replace(/[/\\]/g, " ")}` : ""}.csv`));
    return { outputs: sheets.map(({ source, sheet }, at) => output(source, names[at]!, "text/csv", { kind: "table", make: "csv", read: { ...auto, sheet }, csv })), problems: emptyFiles(sources) };
  },
});

const uniqueSchema = z.strictObject({ ...reading, ...matching, columns: columnList, keep: z.enum(["first", "last"]), format: z.enum(["xlsx", "csv"]) });
export type UniqueSettings = z.infer<typeof uniqueSchema>;
const uniqueRule = ({ columns, keep, header, ignoreCase, ignoreSpaces }: UniqueSettings) => ({ columns, keep, header, ignoreCase, ignoreSpaces });

export const uniqueRowsTool = defineTool<UniqueSettings>({
  ...tableManifest,
  id: "T03",
  slug: "remove-duplicate-rows",
  acceptedTypes: [...csvTypes, xlsx],
  outputTypes: [xlsx, "text/csv"],
  capabilities: ["batch", "preview", "undo"],
  settingsSchema: uniqueSchema,
  defaults: { ...auto, header: true, ignoreCase: false, ignoreSpaces: false, columns: [], keep: "first", format: "xlsx" },
  inspectOptions: (settings, { sheets }, id) => ({ read: readWith(settings, sheets?.[id]), unique: uniqueRule(settings) }),
  plan(sources, settings, { sheets, keptRows }) {
    const missing = sources.filter(({ table }) => (table!.repeated?.missing.length ?? 0) > 0);
    const usable = sources.filter((source) => hasRows(source) && !missing.includes(source));
    const names = uniqueFileNames(usable.map(({ path }) => `${baseName(path)}-unique.${settings.format}`));
    return {
      outputs: usable.map((source, at) =>
        output(source, names[at]!, settings.format === "xlsx" ? xlsx : "text/csv", { kind: "table", make: "unique", read: readWith(settings, sheets?.[source.id]), rule: uniqueRule(settings), keptRows: keptRows?.[source.id] ?? [], format: settings.format }),
      ),
      problems: [...emptyFiles(sources), ...missing.filter(hasRows).map(({ id }) => ({ sourceId: id, reason: "missing-columns" as const }))],
    };
  },
});

const compareSchema = z.strictObject({ ...reading, ...matching, keys: columnList });
export type CompareSettings = z.infer<typeof compareSchema>;

/** The two files in the order they are compared. */
export const comparedFiles = <S>(sources: readonly S[], { swapped }: Edits): S[] => (swapped ? [...sources].reverse() : [...sources]);

export const compareTablesTool = defineTool<CompareSettings>({
  ...tableManifest,
  limits: { ...limits, maxFiles: 2 },
  id: "T04",
  slug: "compare-tables",
  acceptedTypes: [...csvTypes, xlsx],
  outputTypes: [xlsx],
  capabilities: ["preview", "undo"],
  settingsSchema: compareSchema,
  defaults: { ...auto, header: true, ignoreCase: false, ignoreSpaces: false, keys: [] },
  inspectOptions: (settings) => ({ read: readWith(settings) }),
  plan(sources, settings, edits) {
    const [first, second] = comparedFiles(sources, edits);
    if (!first || !second || !sources.every(hasRows)) return { outputs: [], problems: emptyFiles(sources) };
    const { keys, header, ignoreCase, ignoreSpaces } = settings;
    const names = [first, second].map((source) => columnsOf(sheetOf(source, edits), header));
    const usual = usualKey(names[0]!, names[1]!);
    const lacking = [first, second].filter((_, at) => (keys.length === 0 ? usual === undefined : keys.some((key) => !names[at]!.includes(key))));
    if (lacking.length > 0) return { outputs: [], problems: lacking.map(({ id }) => ({ sourceId: id, reason: "missing-columns" as const })) };
    const task: TableTask = {
      kind: "table",
      make: "comparison",
      read: readWith(settings, edits.sheets?.[first.id]),
      readSecond: readWith(settings, edits.sheets?.[second.id]),
      rule: { keys: keys.length > 0 ? keys : [usual!], header, ignoreCase, ignoreSpaces },
      names: [first.path, second.path],
    };
    return { outputs: [{ ...output(first, "comparison.xlsx", xlsx, task), id: `${first.id}+${second.id}:${JSON.stringify(task)}`, inputs: [first.id, second.id] }] };
  },
});
