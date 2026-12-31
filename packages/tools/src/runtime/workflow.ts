import type { Area } from "@ddotskit/codecs/image";
import type { ImageInfo, ImageType } from "@ddotskit/codecs/probe";
import type { ArchiveEntry } from "@ddotskit/codecs/zip";
import type { Recipe } from "@ddotskit/engine";
import { recipeSchemaVersion } from "@ddotskit/engine";
import { manifestSchema, type Limits, type ManifestData } from "@ddotskit/registry";
import { z } from "zod";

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
  | { kind: "entry"; entry: ArchiveEntry };

/** What must be known about a file before planning. */
export type Inspection = "none" | "image" | "content" | "archive";

export interface Facts {
  image?: ImageInfo;
  /** SHA-256 of the whole file. */
  fingerprint?: string;
  entries?: ArchiveEntry[];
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
  name: string;
  type: string;
  width?: number;
  height?: number;
  bytes?: number;
  task?: Task;
}

export type PlanProblem = "too-small" | "unsafe-path" | "encrypted" | "link" | "method";

export interface Plan {
  outputs: PlannedOutput[];
  /** `entry` names the part of an archive that has the problem. */
  problems?: { sourceId: string; reason: PlanProblem; entry?: string }[];
}

/** Everything the shared workspace needs to run a tool or a fixed series of tools. */
export interface Workflow<Settings = unknown> {
  slug: string;
  acceptedTypes: readonly string[];
  outputTypes: readonly string[];
  limits: Limits;
  inspection: Inspection;
  settingsSchema: z.ZodType<Settings>;
  defaults: Settings;
  plan(sources: readonly ReadySource[], settings: Settings): Plan;
  archive?(settings: Settings): { compress: boolean; manifest: boolean };
  toRecipe(id: string, name: string, settings: Settings): Recipe;
  /** Returns undefined for a recipe this workflow cannot run exactly as written. */
  fromRecipe(recipe: Recipe): Settings | undefined;
}

export interface Tool<Settings = unknown> extends Omit<ManifestData, "acceptedTypes" | "outputTypes">, Workflow<Settings> {
  acceptedTypes: string[];
  outputTypes: string[];
}

type ToolDefinition<Settings> = ManifestData & Pick<Workflow<Settings>, "inspection" | "settingsSchema" | "defaults" | "plan" | "archive">;

/** Checks a tool when it is defined, so a malformed one fails the build. */
export function defineTool<Settings extends Recipe["steps"][number]["settings"]>(definition: ToolDefinition<Settings>): Tool<Settings> {
  const { inspection, settingsSchema, defaults, plan, archive, ...data } = definition;
  const manifest = manifestSchema.parse(data);
  return {
    ...manifest,
    inspection,
    settingsSchema,
    defaults: settingsSchema.parse(defaults),
    plan,
    ...(archive && { archive }),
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
