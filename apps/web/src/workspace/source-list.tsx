"use client";
import { packLimits, type PackSnapshot } from "@ddotskit/tools/website-pack";
import { ChooseFiles } from "../components/choose-files.tsx";
import { useLanguage } from "../components/language.tsx";
import { getPackSession } from "./session.ts";

export interface SourceListProps {
  pack: PackSnapshot;
  running: boolean;
  shownSource: string | undefined;
  onShow: (sourceId: string) => void;
}

export function SourceList({ pack, running, shownSource, onShow }: SourceListProps) {
  const { t, say } = useLanguage();
  const session = getPackSession();
  const listed = pack.sources.filter((source) => source.state !== "refused");
  return (
    <section className="files panel">
      <h2>{say(t.photographs, { count: listed.length })}</h2>
      <ul>
        {listed.map(({ id, file, state }) => (
          <li key={id}>
            <button type="button" className="name" aria-pressed={id === shownSource} aria-label={say(t.pack.show, { file: file.name })} disabled={state === "checking"} onClick={() => onShow(id)}>
              <bdi>{file.name}</bdi>
            </button>
            <button type="button" className="remove" aria-label={say(t.pack.remove, { file: file.name })} title={say(t.pack.remove, { file: file.name })} disabled={running} onClick={() => session.remove([id])} />
          </li>
        ))}
      </ul>
      {pack.leftOut > 0 && <p className="hint">{say(t.pack.leftOut, { count: pack.leftOut, limit: packLimits.maxFiles })}</p>}
      <div className="stack">
        <ChooseFiles disabled={running} onFiles={(files) => void session.add(files)}>{t.files.add}</ChooseFiles>
        <button type="button" className="quiet" onClick={() => session.clear()}>{t.pack.removeAll}</button>
      </div>
    </section>
  );
}
