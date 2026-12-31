"use client";
import { agrees, checksumOf, readExpected, type ChecksumSettings } from "@ddotskit/tools/files";
import { useId } from "react";
import { useLanguage } from "../../components/language.tsx";
import { CopyButton } from "../copy-button.tsx";
import type { PanelProps } from "../ui.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";

export function ChecksumView({ session, state, running }: PanelProps<ChecksumSettings>) {
  const { t, say, bytes } = useLanguage();
  const id = useId();
  const pasted = state.edits.expected ?? "";
  const ready = state.sources.filter(({ facts }) => facts?.fingerprint);
  const expected = readExpected(pasted);
  const { items, more } = useShownItems(ready);
  const checking = state.sources.some((source) => source.state === "checking");
  const verdicts = new Map(ready.map((source) => [source.id, expected.length === 0 || checking ? undefined : (agrees(expected, { path: source.path, fingerprint: source.facts!.fingerprint! }) ?? "unlisted")]));
  const count = (verdict: boolean) => [...verdicts.values()].filter((own) => own === verdict).length;
  const [right, wrong] = [count(true), count(false)];
  function paste(text: string) {
    session.edit({ expected: text });
    // The length of a checksum tells how it was made.
    const kinds = new Set(readExpected(text).map(checksumOf));
    const [only] = kinds;
    if (kinds.size === 1 && only !== state.settings.algorithm) session.change({ algorithm: only! });
  }
  return (
    <>
      <section className="listing panel">
        <FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: ready.length })}</FileBar>
        <ul className="hashes">
          {items.map((source) => {
            const verdict = verdicts.get(source.id);
            return (
              <li key={source.id} data-verdict={verdict}>
                <div>
                  <strong><bdi>{source.path}</bdi></strong>
                  <small>{bytes(source.file.size)}</small>
                  <RemoveButton name={source.path} disabled={running} onRemove={() => session.remove([source.id])} />
                </div>
                <code dir="ltr">{source.facts!.fingerprint}</code>
                <div className="row">
                  <CopyButton text={source.facts!.fingerprint!} label={say(t.checksums.copy, { file: source.path })}>{t.checksums.copyShort}</CopyButton>
                  {verdict !== undefined && <p className="verdict"><span className={verdict === true ? "mark-checked" : verdict === false ? "mark-failed" : "mark-none"} />{verdict === true ? t.checksums.same : verdict === false ? t.checksums.different : t.checksums.unlisted}</p>}
                </div>
              </li>
            );
          })}
        </ul>
        {more}
      </section>
      <section className="listing panel">
        <div className="field">
          <label htmlFor={id}><h2>{t.checksums.expected}</h2></label>
          <textarea id={id} rows={3} dir="ltr" spellCheck={false} autoCapitalize="off" autoComplete="off" disabled={running} value={pasted} aria-describedby={`${id}-note`} onChange={(event) => paste(event.target.value)} />
          <p id={`${id}-note`} className="hint">{t.checksums.expectedHint}</p>
        </div>
        <p role="status" className="count">{pasted.trim() !== "" && expected.length === 0 ? t.checksums.noneFound : expected.length > 0 && !checking ? (wrong > 0 ? say(t.checksums.wrong, { count: wrong }) : right > 0 ? say(t.checksums.right, { count: right }) : t.checksums.unlisted) : ""}</p>
      </section>
    </>
  );
}
