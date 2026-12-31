"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { ChooseFiles } from "../components/choose-files.tsx";
import { useLanguage } from "../components/language.tsx";

export interface SourceListProps {
  session: Session<unknown>;
  state: Snapshot<unknown>;
  accept: string | undefined;
  running: boolean;
  shownSource: string | undefined;
  onShow: (sourceId: string) => void;
}

export function SourceList({ session, state, accept, running, shownSource, onShow }: SourceListProps) {
  const { t, say } = useLanguage();
  const listed = state.sources.filter((source) => source.state !== "refused");
  return (
    <section className="files panel">
      <h2>{say(t.counts.photographs, { count: listed.length })}</h2>
      <ul>
        {listed.map(({ id, file, state: checked }) => (
          <li key={id}>
            <button type="button" className="name" aria-pressed={id === shownSource} aria-label={say(t.work.show, { file: file.name })} disabled={checked === "checking"} onClick={() => onShow(id)}>
              <bdi>{file.name}</bdi>
            </button>
            <button type="button" className="remove" aria-label={say(t.work.remove, { file: file.name })} title={say(t.work.remove, { file: file.name })} disabled={running} onClick={() => session.remove([id])} />
          </li>
        ))}
      </ul>
      {state.leftOut > 0 && <p className="hint">{say(t.work.leftOut, { count: state.leftOut, limit: session.workflow.limits.maxFiles })}</p>}
      <div className="stack">
        <ChooseFiles accept={accept} disabled={running} onFiles={(files) => void session.add(files)}>{t.files.addPhotographs}</ChooseFiles>
        <button type="button" className="quiet" onClick={() => session.clear()}>{t.work.removeAll}</button>
      </div>
    </section>
  );
}
