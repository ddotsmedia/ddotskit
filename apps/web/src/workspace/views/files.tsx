"use client";
import { newNames, sameContent, type CreateZipSettings, type DuplicatesSettings, type ExtractZipSettings, type RenameSettings } from "@ddotskit/tools/files";
import type { ReadySource, Snapshot, Source } from "@ddotskit/tools/runtime";
import { useId, useMemo, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";

const isReady = ({ state }: Source) => state === "ready";
const sizeOf = (sources: readonly Source[]) => sources.reduce((sum, { file }) => sum + file.size, 0);

export function RenameView({ session, state, running }: PanelProps<RenameSettings>) {
  const { t, say } = useLanguage();
  const { sources, settings } = state;
  const names = useMemo(
    () => newNames(sources.filter(isReady).map(({ id, path, type, file }): ReadySource => ({ id, path, type, bytes: file.size, modified: file.lastModified })), settings),
    [sources, settings],
  );
  const { items, more } = useShownItems(names);
  const collisions = names.filter(({ numbered }) => numbered).length;
  return (
    <section className="listing panel">
      <FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: names.length })}</FileBar>
      {collisions > 0 && <p className="warning" role="status">{say(t.rename.collisions, { count: collisions })}</p>}
      {names.length > 0 && (
        <table className="names">
          <thead><tr><th scope="col">{t.rename.before}</th><th scope="col">{t.rename.after}</th><td /></tr></thead>
          <tbody>
            {items.map(({ sourceId, from, to, numbered }) => (
              <tr key={sourceId}>
                <td><bdi>{from}</bdi></td>
                <td><bdi>{to}</bdi>{numbered && <small>{t.rename.numbered}</small>}</td>
                <td><RemoveButton name={from} disabled={running} onRemove={() => session.remove([sourceId])} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {more}
    </section>
  );
}

export function CreateZipView({ session, state, running }: PanelProps<CreateZipSettings>) {
  const { t, say, bytes } = useLanguage();
  const { items, more } = useShownItems(state.outputs);
  const sources = new Map(state.sources.map((source) => [source.id, source]));
  const count = say(t.counts.files, { count: state.outputs.length });
  return (
    <section className="listing panel">
      <FileBar session={session as never} state={state} running={running}>{say(t.zip.size, { files: count, size: bytes(sizeOf(state.sources.filter(isReady))) })}</FileBar>
      {items.length > 0 && (
        <ul className="entries" aria-label={t.zip.contents}>
          {items.map(({ id, sourceId, name }) => (
            <li key={id}>
              <PathName path={name} />
              <span>{bytes(sources.get(sourceId)!.file.size)}</span>
              <RemoveButton name={name} disabled={running} onRemove={() => session.remove([sourceId])} />
            </li>
          ))}
        </ul>
      )}
      {more}
    </section>
  );
}

function PathName({ path }: { path: string }) {
  const at = path.lastIndexOf("/") + 1;
  return <bdi className="path"><span>{path.slice(0, at)}</span>{path.slice(at)}</bdi>;
}

/** Files with the same content, and the ones to keep. The first copy is kept unless the person picks another. */
function duplicateGroups(state: Snapshot<unknown>, keep: ReadonlyMap<string, string>) {
  const ready = state.sources.flatMap((source) => (isReady(source) && source.facts?.fingerprint ? [{ ...source, fingerprint: source.facts.fingerprint }] : []));
  return sameContent(ready)
    .filter((files) => files.length > 1)
    .map((files) => {
      const { fingerprint } = files[0]!;
      const confirmed = files.some(({ id }) => state.deselected.has(id));
      const kept = (confirmed ? files.find(({ id }) => !state.deselected.has(id)) : files.find(({ id }) => id === keep.get(fingerprint))) ?? files[0]!;
      return { fingerprint, files, kept, confirmed };
    });
}

export function DuplicatesView({ session, state, running }: PanelProps<DuplicatesSettings>) {
  const { t, say, bytes } = useLanguage();
  const name = useId();
  const [keep, setKeep] = useState<ReadonlyMap<string, string>>(new Map());
  const groups = useMemo(() => duplicateGroups(state, keep), [state, keep]);
  const { items, more } = useShownItems(groups);
  const copies = groups.flatMap(({ files, kept }) => files.filter((file) => file !== kept));
  const waiting = copies.filter(({ id }) => !state.deselected.has(id));
  const leftOut = copies.length - waiting.length;
  const done = state.sources.length > 0 && state.sources.every((source) => source.state !== "checking");
  function choose({ fingerprint, files, confirmed }: (typeof groups)[number], id: string) {
    setKeep(new Map(keep).set(fingerprint, id));
    if (!confirmed) return;
    session.select([id], true);
    session.select(files.flatMap((file) => (file.id === id ? [] : [file.id])), false);
  }
  return (
    <>
      <section className="listing panel">
        <FileBar session={session as never} state={state} running={running}>{copies.length > 0 ? say(t.duplicates.found, { count: copies.length }) : t.duplicates.none}</FileBar>
        <p>
          {say(t.counts.files, { count: state.sources.filter(isReady).length })}
          {copies.length > 0 && <>. {say(t.duplicates.space, { size: bytes(sizeOf(copies)) })}</>}
        </p>
        {done && copies.length > 0 && (
          <div className="confirm">
            {waiting.length > 0 && <button type="button" className="primary" onClick={() => session.select(waiting.map(({ id }) => id), false)}>{say(t.duplicates.confirm, { count: waiting.length })}</button>}
            {leftOut > 0 && <button type="button" onClick={() => session.select(copies.map(({ id }) => id), true)}>{t.duplicates.putBack}</button>}
            <p role="status">{leftOut > 0 && say(t.duplicates.confirmed, { count: leftOut })}</p>
          </div>
        )}
      </section>
      {items.map((group) => (
        <fieldset key={group.fingerprint} className="group panel">
          <legend>{say(t.duplicates.group, { count: group.files.length })}</legend>
          {group.files.map((file) => {
            const isKept = file === group.kept;
            const out = state.deselected.has(file.id);
            return (
              <label key={file.id} data-out={out || undefined}>
                <input type="radio" name={`${name}-${group.fingerprint}`} aria-label={say(t.duplicates.keep, { file: file.path })} checked={isKept} disabled={running} onChange={() => choose(group, file.id)} />
                <PathName path={file.path} />
                <span>{bytes(file.file.size)}</span>
                <strong>{isKept ? t.duplicates.kept : out ? t.duplicates.leftOut : t.duplicates.copy}</strong>
              </label>
            );
          })}
        </fieldset>
      ))}
      {more}
    </>
  );
}

export function ExtractView({ session, state, running }: PanelProps<ExtractZipSettings>) {
  const { t, say, bytes } = useLanguage();
  const { plan, outputs, sources, deselected } = state;
  const { items, more } = useShownItems(plan.outputs);
  const ready = sources.filter(isReady);
  const ids = plan.outputs.map(({ id }) => id);
  const size = outputs.reduce((sum, { bytes = 0 }) => sum + bytes, 0);
  return (
    <section className="listing panel">
      <FileBar archives session={session as never} state={state} running={running}>
        {ids.length > 0 ? say(t.extract.selected, { done: outputs.length, total: ids.length, size: bytes(size) }) : t.extract.empty}
      </FileBar>
      {state.tooLarge && <p className="warning" role="alert">{say(t.extract.tooLarge, { size: bytes(session.workflow.limits.maxExpandedBytes!) })}</p>}
      {ids.length > 1 && (
        <div className="row">
          <button type="button" disabled={running || outputs.length === ids.length} onClick={() => session.select(ids, true)}>{t.extract.all}</button>
          <button type="button" disabled={running || outputs.length === 0} onClick={() => session.select(ids, false)}>{t.extract.none}</button>
        </div>
      )}
      {ready.map(({ id, path }) => {
        const own = items.filter(({ sourceId }) => sourceId === id);
        return (
          <section key={id} className="archive">
            <h2><bdi>{path}</bdi><RemoveButton name={path} disabled={running} onRemove={() => session.remove([id])} /></h2>
            <ul className="entries">
              {own.map((output) => (
                <li key={output.id}>
                  <label>
                    <input type="checkbox" disabled={running} checked={!deselected.has(output.id)} onChange={(event) => session.select([output.id], event.target.checked)} />
                    <PathName path={output.name} />
                  </label>
                  <span>{bytes(output.bytes ?? 0)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {more}
    </section>
  );
}
