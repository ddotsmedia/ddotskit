"use client";
import { groupParts, sizeUnits, type JoinFilesSettings, type SplitFileSettings } from "@ddotskit/tools/files";
import type { ReadySource, Source } from "@ddotskit/tools/runtime";
import { useMemo } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";

const isReady = ({ state }: Source) => state === "ready";

export function SplitFileView({ session, state, running }: PanelProps<SplitFileSettings>) {
  const { t, say, bytes } = useLanguage();
  const ready = state.sources.filter(isReady);
  const { items, more } = useShownItems(ready);
  return (
    <section className="listing panel">
      <FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: ready.length })}</FileBar>
      <ul className="hashes">
        {items.map(({ id, path, file }) => {
          const parts = state.outputs.filter(({ sourceId }) => sourceId === id);
          const [first, last] = [parts[0], parts.at(-1)];
          return (
            <li key={id}>
              <div><strong><bdi>{path}</bdi></strong><small>{bytes(file.size)}</small><RemoveButton name={path} disabled={running} onRemove={() => session.remove([id])} /></div>
              {first && last ? (
                <>
                  <p>{say(t.parts.count, { count: parts.length })}</p>
                  <code dir="ltr">{first.name} … {last.name}</code>
                </>
              ) : <p className="hint">{file.size > state.settings.size * sizeUnits[state.settings.unit] ? t.parts.tooMany : t.parts.whole}</p>}
            </li>
          );
        })}
      </ul>
      {more}
    </section>
  );
}

export function JoinFilesView({ session, state, running }: PanelProps<JoinFilesSettings>) {
  const { t, say, bytes } = useLanguage();
  const ready = state.sources.filter(isReady);
  const { groups, others } = useMemo(() => groupParts(state.sources.filter(isReady).map(({ id, path, type, file }): ReadySource => ({ id, path, type, bytes: file.size, modified: file.lastModified }))), [state.sources]);
  const { items, more } = useShownItems(groups);
  return (
    <section className="listing panel">
      <FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: ready.length })}</FileBar>
      <ul className="hashes">
        {items.map(({ name, parts, missing, repeated }) => {
          const complete = missing.length + repeated.length === 0;
          return (
            <li key={name}>
              <div>
                <strong><bdi>{name}</bdi></strong>
                <small>{bytes(parts.reduce((sum, part) => sum + part.bytes, 0))}</small>
                <RemoveButton name={name} disabled={running} onRemove={() => session.remove(parts.map(({ id }) => id))} />
              </div>
              <p className="verdict"><span className={complete ? "mark-checked" : "mark-failed"} />{say(t.parts.count, { count: parts.length })}</p>
              {missing.length > 0 && <p className="error">{say(t.parts.missing, { numbers: numbersOf(missing) })}</p>}
              {repeated.length > 0 && <p className="error">{say(t.parts.repeated, { numbers: numbersOf(repeated) })}</p>}
            </li>
          );
        })}
        {others.map(({ id, path }) => (
          <li key={id}>
            <div><strong><bdi>{path}</bdi></strong><RemoveButton name={path} disabled={running} onRemove={() => session.remove([id])} /></div>
            <p className="error">{t.parts.unnumbered}</p>
          </li>
        ))}
      </ul>
      {more}
      {groups.length > 0 && <p className="hint">{t.parts.last}</p>}
    </section>
  );
}

const numbersOf = (numbers: readonly number[]) => `\u2066${numbers.slice(0, 20).map((number) => String(number).padStart(3, "0")).join(", ")}${numbers.length > 20 ? " …" : ""}\u2069`;
