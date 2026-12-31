"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { useState } from "react";
import { useLanguage } from "../components/language.tsx";
import { download, downloadAll, lastPart } from "./files.ts";
import { canSaveToFolder, saveToFolder } from "./save-to-folder.ts";
import type { ToolUi } from "./ui.ts";

export interface Take {
  label: string;
  /** What happened, or what the person will get. */
  note: string | undefined;
  disabled: boolean;
  /** True once the files on screen have been taken. */
  taken: boolean;
  run: () => void;
}

/** Decides how finished files leave the page: into a folder, as one file, or in a ZIP. */
export function useTake(ui: ToolUi, session: Session<unknown>, state: Snapshot<unknown>, recipeName: string): Take {
  const { t, say, bytes } = useLanguage();
  const [done, setDone] = useState<{ outputs: unknown; count: number; note: string; failed: boolean }>();
  const [saving, setSaving] = useState(false);
  const ready = state.outputs.flatMap(({ id, name }) => {
    const content = state.results.get(id)?.content;
    return content ? [{ name, content }] : [];
  });
  const extracts = ui.opens === "archives";
  const single = !ui.alwaysZip && ready.length === 1 && state.outputs.length === 1;
  const current = done?.outputs === state.outputs && done.count === ready.length ? done : undefined;
  const finish = (note: string, failed = false) => setDone({ outputs: state.outputs, count: ready.length, note, failed });

  async function takeFiles() {
    if (single && !(extracts && canSaveToFolder())) {
      download(ready[0]!.content, lastPart(ready[0]!.name));
      finish(t.results.saved);
    } else if (extracts && canSaveToFolder()) {
      const saved = await saveToFolder(ready);
      if (saved) finish(say(saved.failed ? t.extract.folderFailed : t.extract.savedToFolder, { count: saved.count, folder: saved.folder }), saved.failed);
    } else if (extracts) {
      await downloadAll(ready);
      finish(t.results.saved);
    } else {
      const archive = await session.export(recipeName);
      if (!archive) return;
      download(archive, ui.archiveName);
      finish(t.results.exported);
    }
  }

  const total = ready.reduce((sum, { content }) => sum + content.size, 0);
  const withManifest = session.workflow.archive?.(state.settings).manifest ?? true;
  const label = state.exporting
    ? t.work.preparing
    : extracts && canSaveToFolder()
      ? t.extract.toFolder
      : single
        ? t.work[ui.kind].saveOne
        : extracts
          ? say(t.extract.toDownloads, { count: ready.length })
          : session.workflow.archive
            ? t.zip.export
            : t.results.export;
  const plan = extracts ? (canSaveToFolder() || single ? undefined : t.extract.manyHint) : single || !withManifest ? bytes(total) : say(t.results.manifest, { size: bytes(total) });
  return {
    label,
    note: state.exportFailed ? t.work.exportFailed : (current?.note ?? (ready.length > 0 ? plan : undefined)),
    disabled: ready.length === 0 || state.exporting || saving || state.sources.some((source) => source.state === "checking"),
    taken: current !== undefined && !current.failed,
    run: () => {
      setSaving(true);
      void takeFiles().finally(() => setSaving(false));
    },
  };
}
