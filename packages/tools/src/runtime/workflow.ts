import type { Area } from "@ddotskit/codecs/image";
import type { ImageInfo, ImageType } from "@ddotskit/codecs/probe";
import type { PageChoice, PdfFacts } from "@ddotskit/codecs/pdf";
import type { ArchiveEntry } from "@ddotskit/codecs/zip";
import type { Recipe } from "@ddotskit/engine";
import { recipeSchemaVersion } from "@ddotskit/engine";
import { manifestSchema, type Limits, type ManifestData } from "@ddotskit/registry";
import { z } from "zod";
import type { TableFacts, TableTask, UniqueRule } from "../tables/task.ts";

// Code must run without `eval`, which Zod otherwise uses.
z.config({ jitless: true });

/** What a worker has to do for one output. Files that only get a new name need no task. */
export type Task =
  | {
      kind: "image";
      area?: Area;
      width: number;
      height: number;
      format: ImageType;
      quality: number;
      /** Fills transparent areas in formats without transparency. */
      background: string;
      limit?: { maxBytes: number; mayShrink: boolean };
    }
  | { kind: "entry"; entry: ArchiveEntry }
  | { kind: "pdf"; pages: PageChoice[] }
  | TableTask;

/** What must be known about a file before planning. */
export type Inspection = "none" | "image" | "content" | "archive" | "pdf" | "table";

export interface Facts {
  image?: ImageInfo;
  /** SHA-256 of the whole file. */
  fingerprint?: string;
  entries?: ArchiveEntry[];
  pdf?: PdfFacts;
  table?: TableFacts;
}

export interface PageRef {
  source: string;
  page: number;
  /** Clockwise degrees. */
  turn: number;
}

/**
 * Choices about the files on screen. They can be undone like settings, but a recipe never carries them,
 * because they mean nothing for other files.
 */
export interface Edits {
  /** `seen` tells a file that was added later from one whose pages were all removed. */
  board?: { seen: string[]; pages: PageRef[] };
  /** The sheet to use in each workbook. */
  sheets?: Record<string, string>;
  /** Repeated rows that the person decided to keep. Numbered from 0 within the sheet. */
  keptRows?: Record<string, number[]>;
  /** Compares the second file with the first. */
  swapped?: boolean;
}

export interface ReadySource extends Facts {
  id: string;
  /** Includes the folder when the person dropped one. */
  path: string;
  type: string;
  bytes: number;
  modified: number;
}

export interface PlannedOutput {
  /** Changes whenever the content would, so finished work is reused only while it is right. */
  id: string;
  sourceId: string;
  /** Every file the work needs, in the order the task counts them. Left out when it is only `sourceId`. */
  inputs?: string[];
  name: string;
  type: string;
  width?: number;
  height?: number;
  bytes?: number;
  task?: Task;
}

export type PlanProblem = "too-small" | "unsafe-path" | "encrypted" | "link" | "method" | "page-range" | "missing-columns" | "empty";

export interface Plan {
  outputs: PlannedOutput[];
  /** `entry` names the part of an archive that has the problem. */
  problems?: { sourceId: string; reason: PlanProblem; entry?: string }[];
}

export type WorkerKind = "files" | "pdf" | "tables";
export type InspectOptions = Pick<TableTask, "read"> & { unique?: UniqueRule };

/** Everything the shared workspace needs to run a tool or a fixed series of tools. */
export interface Workflow<Settings = unknown> {
  slug: string;
  acceptedTypes: readonly string[];
  outputTypes: readonly string[];
  limits: Limits;
  inspection: Inspection;
  settingsSchema: z.ZodType<Settings>;
  defaults: Settings;
  /** Libraries for documents are large, so each family has a worker of its own. */
  worker?: WorkerKind;
  plan(sources: readonly ReadySource[], settings: Settings, edits: Edits): Plan;
  /** What inspection depends on. When it changes, the files are read again. */
  inspectOptions?(settings: Settings, edits: Edits, sourceId: string): InspectOptions;
  archive?(settings: Settings): { compress: boolean; manifest: boolean };
  toRecipe(id: string, name: string, settings: Settings): Recipe;
  /** Returns undefined for a recipe this workflow cannot run exactly as written. */
  fromRecipe(recipe: Recipe): Settings | undefined;
}

export interface Tool<Settings = unknown> extends Omit<ManifestData, "acceptedTypes" | "outputTypes">, Workflow<Settings> {
  acceptedTypes: string[];
  outputTypes: string[];
}

type ToolDefinition<Settings> = ManifestData & Pick<Workflow<Settings>, "inspection" | "settingsSchema" | "defaults" | "plan" | "archive" | "worker" | "inspectOptions">;

/** Checks a tool when it is defined, so a malformed one fails the build. */
export function defineTool<Settings extends Recipe["steps"][number]["settings"]>(definition: ToolDefinition<Settings>): Tool<Settings> {
  const { inspection, settingsSchema, defaults, plan, archive, worker, inspectOptions, ...data } = definition;
  const manifest = manifestSchema.parse(data);
  return {
    ...manifest,
    inspection,
    settingsSchema,
    defaults: settingsSchema.parse(defaults),
    plan,
    ...(archive && { archive }),
    ...(worker && { worker }),
    ...(inspectOptions && { inspectOptions }),
    toRecipe: (id, name, settings) => ({ schemaVersion: recipeSchemaVersion, id, name, steps: [{ toolId: manifest.id, toolVersion: manifest.version, settings }] }),
    fromRecipe({ steps }) {
      const [step] = steps;
      if (steps.length !== 1 || step?.toolId !== manifest.id || step.toolVersion !== manifest.version) return undefined;
      return settingsSchema.safeParse(step.settings).data;
    },
  };
}

export function withTask(output: Omit<PlannedOutput, "id" | "task">, task: Extract<Task, { kind: "image" }>): PlannedOutput {
  return { ...output, id: `${output.sourceId}:${JSON.stringify(task)}`, task };
}
