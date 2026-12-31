import { delimiters, encodings } from "@ddotskit/codecs/csv";
import { columnNames, longestName } from "@ddotskit/codecs/table";
import { z } from "zod";
import type { Edits, PlannedOutput, ReadySource } from "../runtime/workflow.ts";
import type { ReadOptions, SheetFacts, TableTask } from "./task.ts";

export const xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const csvTypes = ["text/csv", "text/tab-separated-values", "text/plain"];

/** Provisional limits, to be tuned with memory measurements on real phones. */
export const limits = { maxFiles: 20, maxBytesPerFile: 30_000_000, maxTotalBytes: 150_000_000, maxCells: 1_000_000, maxExpandedBytes: 300_000_000 };

export const tableManifest = {
  version: 1,
  studio: "tables" as const,
  mode: "on-device" as const,
  limits,
  inspection: "table" as const,
  worker: "tables" as const,
};

export const reading = {
  encoding: z.enum(["auto", ...encodings]),
  delimiter: z.enum(["auto", ...delimiters]),
};
export const matching = { header: z.boolean(), ignoreCase: z.boolean(), ignoreSpaces: z.boolean() };
const columnName = z.string().min(1).max(longestName);
export const columnList = z.array(columnName).max(50);
/** For choosing columns, where a wide table can need all of its names. */
export const longColumnList = z.array(columnName).max(300);
export const auto = { encoding: "auto", delimiter: "auto" } as const;

export const readWith = (settings: Pick<ReadOptions, "encoding" | "delimiter">, sheet?: string): ReadOptions => ({ encoding: settings.encoding, delimiter: settings.delimiter, ...(sheet !== undefined && { sheet }) });
export const output = (source: ReadySource, name: string, type: string, task: TableTask): PlannedOutput => ({ id: `${source.id}:${JSON.stringify(task)}`, sourceId: source.id, name, type, task });
export const hasRows = ({ table }: ReadySource) => table!.sheets.some(({ rows }) => rows > 0);
export const emptyFiles = (sources: readonly ReadySource[]) => sources.filter((source) => !hasRows(source)).map(({ id }) => ({ sourceId: id, reason: "empty" as const }));

/** The sheet that the person chose, or the first one. */
export const sheetOf = ({ id, table }: Pick<ReadySource, "id" | "table">, edits: Edits): SheetFacts => table!.sheets.find(({ name }) => name === edits.sheets?.[id]) ?? table!.sheets[0]!;
export const columnsOf = ({ first, width }: SheetFacts, header: boolean) => columnNames(first, width, header);
