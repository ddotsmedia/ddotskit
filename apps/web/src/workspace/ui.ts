import type { PlannedOutput, Session, Snapshot, Source } from "@ddotskit/tools/runtime";
import type { ComponentType } from "react";
import type { Messages } from "../i18n/en.ts";
import type { Opens } from "./opens.ts";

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

export interface OutcomeProps {
  state: Snapshot<unknown>;
}

interface UiParts<Settings> {
  /** Decides which words the workspace uses. */
  kind: "images" | "files" | "documents";
  View: ComponentType<PanelProps<Settings>>;
  Settings?: ComponentType<PanelProps<Settings>>;
  /** Shown above the receipt, for tools whose answer is more than a file. */
  Outcome?: ComponentType<OutcomeProps>;
  /** Texts that are written into the finished file. */
  words?: (t: Messages) => Readonly<Record<string, string>>;
  opens: Opens;
  samples: readonly string[];
  archiveName: string;
  /** Works on settings alone, without files. */
  standalone?: boolean;
  /** Several outputs per file, or a ZIP is the point, so one file is never offered on its own. */
  alwaysZip?: boolean;
  /** Has nothing that could be undone. */
  fixed?: boolean;
  /** Fetches what the tool shows once files are open, so that it is there at once. */
  load?: () => Promise<unknown>;
}

export type ToolUi = UiParts<unknown>;
/** Each tool's parts agree on its settings. The workspace passes them along without looking inside. */
export const toolUi = <Settings,>(parts: UiParts<Settings>) => parts as unknown as ToolUi;
