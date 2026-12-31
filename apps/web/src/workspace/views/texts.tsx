"use client";
import { compareTexts, longestText, readToken, type CompareTextSettings, type LineChange, type TokenSettings } from "@ddotskit/tools/data";
import { useDeferredValue, useEffect, useId, useMemo, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import { useStarted } from "../../components/use-started.ts";
import { CopyButton } from "../copy-button.tsx";
import type { PanelProps } from "../ui.ts";
import { useShownItems } from "./file-bar.tsx";

const plainField = { spellCheck: false, autoCapitalize: "off", autoComplete: "off" } as const;
/** Equal lines that stay visible around each change. */
const context = 3;

type Row = LineChange | { kind: "gap"; lines: number; at: number };

/** Folds long stretches without a change, so that the changes stand together. */
function folded(changes: readonly LineChange[]): Row[] {
  const near = new Uint8Array(changes.length);
  changes.forEach(({ kind }, at) => kind !== "same" && near.fill(1, Math.max(0, at - context), at + context + 1));
  const rows: Row[] = [];
  changes.forEach((change, at) => {
    const last = rows.at(-1);
    if (near[at]) rows.push(change);
    else if (last?.kind === "gap") last.lines++;
    else rows.push({ kind: "gap", lines: 1, at });
  });
  return rows;
}

export function CompareTextView({ session, state: { settings, edits } }: PanelProps<CompareTextSettings>) {
  const { t, say } = useLanguage();
  const id = useId();
  const started = useStarted();
  const [first, second] = edits.texts ?? ["", ""];
  // Typing stays smooth while a long comparison is worked out.
  const [shownFirst, shownSecond] = [useDeferredValue(first), useDeferredValue(second)];
  const changes = useMemo(() => compareTexts(shownFirst, shownSecond, settings), [shownFirst, shownSecond, settings]);
  const rows = useMemo(() => folded(changes), [changes]);
  const { items, more } = useShownItems(rows, 300);
  const count = (kind: LineChange["kind"]) => changes.filter((change) => change.kind === kind).length;
  const [added, removed] = [count("added"), count("removed")];
  const waiting = first === "" && second === "";
  const same = added + removed === 0;
  const box = (at: 0 | 1, label: string) => (
    <div className="field">
      <label htmlFor={`${id}-${at}`}><h2>{label}</h2></label>
      <textarea id={`${id}-${at}`} rows={9} dir="auto" {...plainField} maxLength={longestText} disabled={!started} value={at === 0 ? first : second} onChange={(event) => session.edit({ texts: at === 0 ? [event.target.value, second] : [first, event.target.value] })} />
    </div>
  );
  return (
    <>
      <section className="listing panel">
        <div className="two-texts">{box(0, t.compareText.first)}{box(1, t.compareText.second)}</div>
        <div className="row"><button type="button" disabled={waiting} onClick={() => session.edit({ texts: [second, first] })}>{t.compareText.swap}</button></div>
      </section>
      <section className="listing panel" aria-labelledby={`${id}-result`}>
        <h2 id={`${id}-result`}>{t.compareText.result}</h2>
        <p role="status" className="count">{waiting ? t.compareText.waiting : same ? t.compareText.same : `${say(t.compareText.added, { count: added })} ${say(t.compareText.removed, { count: removed })}`}</p>
        {!same && (
          <div className="lines" dir="ltr" tabIndex={0} role="region" aria-labelledby={`${id}-result`}>
            <table>
              <thead className="unseen"><tr><th>{t.compareText.first}</th><th>{t.compareText.second}</th><th>{t.compareText.kind}</th><th>{t.compareText.line}</th></tr></thead>
              <tbody>{items.map((row) => <Line key={row.kind === "gap" ? `gap${row.at}` : `${row.kind}${"first" in row ? row.first : row.second}`} row={row} />)}</tbody>
            </table>
          </div>
        )}
        {!same && more}
      </section>
    </>
  );
}

function Line({ row }: { row: Row }) {
  const { t, say } = useLanguage();
  if (row.kind === "gap") return <tr className="gap"><td colSpan={4}><bdi>{say(t.compareText.equal, { count: row.lines })}</bdi></td></tr>;
  const sign = { same: "", added: "+", removed: "−" }[row.kind];
  return (
    <tr data-kind={row.kind}>
      <td>{"first" in row && row.first}</td>
      <td>{"second" in row && row.second}</td>
      <td><span aria-hidden="true">{sign}</span><span className="unseen">{t.compareText.kinds[row.kind]}</span></td>
      <td dir="auto">{row.kind === "same" ? row.text : row.parts.map(({ text, changed }, at) => (changed ? <mark key={at}>{text}</mark> : text))}</td>
    </tr>
  );
}

const minute = 60_000;
export function TokenView({ session, state: { edits } }: PanelProps<TokenSettings>) {
  const { t, say, locale } = useLanguage();
  const id = useId();
  const started = useStarted();
  const text = edits.text ?? "";
  const read = useMemo(() => (text.trim() === "" ? undefined : readToken(text)), [text]);
  const token = read && "token" in read ? read.token : undefined;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), minute / 4);
    return () => clearInterval(timer);
  }, []);
  // Latin digits, as everywhere else on the page.
  const when = useMemo(() => new Intl.DateTimeFormat(locale === "ar" ? "ar-AE-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "medium" }), [locale]);
  const times = token && (["issued", "starts", "ends"] as const).flatMap((name) => (token.times[name] === undefined ? [] : [{ name, time: token.times[name] }]));
  const state = token && (token.times.ends !== undefined && token.times.ends <= now ? "ended" : token.times.starts !== undefined && token.times.starts > now ? "early" : token.times.ends !== undefined ? "running" : "endless");
  return (
    <>
      <section className="listing panel">
        <div className="field">
          <label htmlFor={id}><h2>{t.token.label}</h2></label>
          <textarea id={id} rows={5} dir="ltr" {...plainField} maxLength={longestText} disabled={!started} aria-invalid={Boolean(read && "problem" in read)} aria-describedby={`${id}-note`} value={text} onChange={(event) => session.edit({ text: event.target.value })} />
          <p id={`${id}-note`} role="status" className="error">{read && "problem" in read && t.token.problems[read.problem]}</p>
          <p className="hint">{t.token.careful}</p>
        </div>
      </section>
      {token && (
        <section className="listing panel" aria-label={t.token.result}>
          <p className="verdict"><span className={state === "ended" ? "mark-failed" : state === "early" ? "mark-none" : "mark-checked"} />{t.token.states[state!]}</p>
          {times!.length > 0 && <dl className="times">{times!.map(({ name, time }) => <div key={name}><dt>{t.token.times[name]}</dt><dd><time dateTime={new Date(time).toISOString()}>{when.format(time)}</time></dd></div>)}</dl>}
          {token.unsigned && <p className="warning">{t.token.unsigned}</p>}
          <Json title={t.token.payload} text={token.payload} />
          <Json title={t.token.header} text={token.header} />
          <p className="hint">{token.algorithm ? say(t.token.signature, { algorithm: token.algorithm }) : t.token.noAlgorithm}</p>
        </section>
      )}
    </>
  );
}

function Json({ title, text }: { title: string; text: string }) {
  const { t, say } = useLanguage();
  const id = useId();
  return (
    <div className="token-part">
      <div className="table-title"><h2 id={id}>{title}</h2><CopyButton text={text} label={say(t.token.copy, { part: title })}>{t.checksums.copyShort}</CopyButton></div>
      <pre dir="ltr" tabIndex={0} role="region" aria-labelledby={id}><code>{text}</code></pre>
    </div>
  );
}
