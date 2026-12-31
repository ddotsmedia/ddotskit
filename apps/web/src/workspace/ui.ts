import type { PlannedOutput, Session, Snapshot, Source } from "@ddotskit/tools/runtime";
import type { ComponentType } from "react";

/** What the person is looking at. Shared by the picture and the settings, which can describe it in pixels. */
export interface Shown {
  source: Source | undefined;
  output: PlannedOutput | undefined;
  showOutput: (id: string) => void;
}

export interface PanelProps<Settings> {
  session: Session<Settings>;
  state: Snapshot<Settings>;
  running: boolean;
  shown: Shown;
}

interface UiParts<Settings> {
  /** Decides which words the workspace uses. */
  kind: "images" | "files";
  View: ComponentType<PanelProps<Settings>>;
  Settings?: ComponentType<PanelProps<Settings>>;
  opens: "photographs" | "files" | "archives";
  samples: readonly string[];
  archiveName: string;
  /** Several outputs per file, or a ZIP is the point, so one file is never offered on its own. */
  alwaysZip?: boolean;
}

export type ToolUi = UiParts<unknown>;
/** Each tool's parts agree on its settings. The workspace passes them along without looking inside. */
export const toolUi = <Settings,>(parts: UiParts<Settings>) => parts as unknown as ToolUi;
