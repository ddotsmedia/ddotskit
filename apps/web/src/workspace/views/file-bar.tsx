"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { useState, type ReactNode } from "react";
import { ChooseFiles } from "../../components/choose-files.tsx";
import { useLanguage } from "../../components/language.tsx";
import type { Slug } from "../../components/tool-cards.ts";
import { opens } from "../opens.ts";
import { toolUis } from "../tool-uis.ts";

const usual = 200;

/** Shows long lists in portions, so a thousand files do not slow the page down. */
export function useShownItems<Item>(items: readonly Item[], page = usual) {
  const { t, say } = useLanguage();
  const [limit, setLimit] = useState(page);
  const hidden = items.length - limit;
  return {
    items: items.slice(0, limit),
    more: hidden > 0 && <button type="button" className="more" onClick={() => setLimit(limit + page)}>{say(t.work.showMore, { count: Math.min(page, hidden) })}</button>,
  };
}

interface FileBarProps {
  session: Session<never>;
  state: Snapshot<unknown>;
  running: boolean;
  /** Hides adding when the tool has all the files it can take. */
  full?: boolean;
  children: ReactNode;
}

/** The heading of a file list, with everything that changes which files are in it. */
export function FileBar({ session, state, running, full = false, children }: FileBarProps) {
  const { t, say } = useLanguage();
  const add = (files: Parameters<typeof session.add>[0]) => void session.add(files);
  const checking = state.sources.some((source) => source.state === "checking");
  const { accept, add: addText, folder } = opens[toolUis[session.workflow.slug as Slug].opens];
  return (
    <div className="file-bar">
      <div>
        <p className="count" data-testid="progress" role="status">{checking ? t.work.checking : children}</p>
        {state.leftOut > 0 && <p className="hint">{say(t.work.leftOut, { count: state.leftOut, limit: session.workflow.limits.maxFiles })}</p>}
      </div>
      <div className="row">
        {!full && state.sources.length < session.workflow.limits.maxFiles && <ChooseFiles disabled={running} accept={accept} onFiles={add}>{t.files[addText]}</ChooseFiles>}
        {folder && <ChooseFiles folder disabled={running} onFiles={add}>{t.files.addFolder}</ChooseFiles>}
        <button type="button" className="quiet" onClick={() => session.clear()}>{t.work.removeAll}</button>
      </div>
    </div>
  );
}

export function RemoveButton({ name, disabled, onRemove }: { name: string; disabled: boolean; onRemove: () => void }) {
  const { t, say } = useLanguage();
  const label = say(t.work.remove, { file: name });
  return <button type="button" className="remove" aria-label={label} title={label} disabled={disabled} onClick={onRemove} />;
}
