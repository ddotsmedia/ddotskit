"use client";
import type { ReadySource, Source } from "@ddotskit/tools/runtime";
import { comparedFiles, schemaOf, type CompareJsonSettings, type DiffKind, type FormatSettings, type JsonToCsvSettings, type ValidateSettings } from "@ddotskit/tools/data";
import { cellText } from "@ddotskit/tools/tables";
import { useEffect, useId, useState, type ReactNode } from "react";
import { useLanguage } from "../../components/language.tsx";
import { CopyButton } from "../copy-button.tsx";
import type { OutcomeProps, PanelProps } from "../ui.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";

type Facts = NonNullable<ReadySource["json"]>;
type JsonSource = Source & { facts: { json: Facts } };
/** Files keep their last facts while they are read again, so the screen stays in place. */
const isOpen = (source: Source): source is JsonSource => source.facts?.json !== undefined && (source.state === "ready" || source.state === "checking");
const shownLines = 40;
/** Larger texts would make typing slow. */
const editable = 500_000;

function Code({ text, label, lines = shownLines }: { text: string; label: string; lines?: number }) {
  const all = text.replace(/^\ufeff/, "").replace(/\n$/, "").split("\n", lines + 1);
  return (
    <div className="code" tabIndex={0} role="region" aria-label={label} dir="ltr">
      <ol style={{ counterReset: "list-item 0" }}>{all.slice(0, lines).map((line, at) => <li key={at}><code>{line.length > 400 ? `${line.slice(0, 400)}…` : line || " "}</code></li>)}</ol>
    </div>
  );
}

function ErrorPlace({ error }: { error: NonNullable<Facts["error"]> }) {
  const { t, say } = useLanguage();
  return (
    <div className="json-error">
      <p><span className="mark-failed" /><strong>{t.json.errors[error.code]}</strong></p>
      <p>{say(t.json.place, { line: error.line, column: error.column })}</p>
      <div className="code" dir="ltr">
        <ol style={{ counterReset: `list-item ${error.lines[0]!.number - 1}` }}>
          {error.lines.map(({ number, text }) => (
            <li key={number} data-wrong={number === error.line || undefined}>
              <code>
                {number === error.line ? (
                  <>{text.slice(0, error.before)}<mark>{text.slice(error.before, error.before + 1) || " "}</mark>{text.slice(error.before + 1)}</>
                ) : text || " "}
              </code>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function EditText({ source, onDone }: { source: JsonSource; onDone: (text?: string) => void }) {
  const { t } = useLanguage();
  const id = useId();
  const [text, setText] = useState<string>();
  useEffect(() => {
    let wanted = true;
    void source.file.text().then((own) => wanted && setText(own));
    return () => void (wanted = false);
  }, [source.file]);
  return (
    <form
      className="paste"
      onSubmit={(event) => {
        event.preventDefault();
        onDone(text);
      }}
    >
      <label htmlFor={id}>{t.json.edit}</label>
      <textarea id={id} rows={16} dir="ltr" spellCheck={false} autoCapitalize="off" autoComplete="off" disabled={text === undefined} value={text ?? ""} onChange={(event) => setText(event.target.value)} />
      <div className="row">
        <button type="submit" className="primary" disabled={text === undefined}>{t.json.check}</button>
        <button type="button" onClick={() => onDone()}>{t.work.cancel}</button>
      </div>
    </form>
  );
}

interface FileProps {
  session: PanelProps<never>["session"];
  source: JsonSource;
  running: boolean;
  children?: ReactNode;
  /** Shown in place of the text. */
  instead?: ReactNode;
}

function JsonFile({ session, source, running, children, instead }: FileProps) {
  const { t, say } = useLanguage();
  const [editing, setEditing] = useState(false);
  const { error, lines, start, repeated } = source.facts.json;
  const label = say(t.tables.preview, { file: source.path });
  return (
    <section className="listing panel">
      <div className="table-title">
        <div>
          <h2><bdi>{source.path}</bdi></h2>
          <p className="hint" id={`verdict-${source.id}`} tabIndex={-1}>{say(t.counts.lines, { count: lines })}. {error ? t.json.invalid : t.json.valid}</p>
        </div>
        <div className="row">
          {!editing && source.file.size <= editable && <button type="button" className="quiet" disabled={running} aria-label={say(t.json.editFile, { file: source.path })} onClick={() => setEditing(true)}>{t.json.edit}</button>}
          <RemoveButton name={source.path} disabled={running} onRemove={() => session.remove([source.id])} />
        </div>
      </div>
      {children}
      {editing ? (
        <EditText
          source={source}
          onDone={(text) => {
            setEditing(false);
            if (text === undefined) return;
            // The new file stands in the same place. Its verdict gets the focus, so it is also read aloud.
            const at = session.getSnapshot().sources.findIndex(({ id }) => id === source.id);
            void session.replace(source.id, new File([text], source.file.name, { type: source.file.type })).then(() => requestAnimationFrame(() => document.getElementById(`verdict-${session.getSnapshot().sources[at]?.id}`)?.focus()));
          }}
        />
      ) : error ? <ErrorPlace error={error} /> : (
        <>
          {repeated.length > 0 && <p className="warning">{say(t.json.repeated, { count: repeated.length, key: `\u2068${repeated[0]!.key}\u2069`, line: repeated[0]!.line })}</p>}
          {instead ?? <Code text={start} label={label} />}
          {!instead && lines > shownLines && <p className="hint">{say(t.json.moreLines, { count: shownLines })}</p>}
        </>
      )}
    </section>
  );
}

export function FormatView({ session, state, running }: PanelProps<FormatSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => <JsonFile key={source.id} session={session as never} source={source} running={running} />)}
    </>
  );
}

export function ValidateView({ session, state, running }: PanelProps<ValidateSettings>) {
  const { t, say } = useLanguage();
  const name = useId();
  const open = state.sources.filter(isOpen);
  const schema = schemaOf(open.map((source) => ({ id: source.id, json: source.facts.json })), state.edits)?.id;
  const others = open.length - (schema ? 1 : 0);
  return (
    <>
      <section className="listing panel">
        <FileBar session={session as never} state={state} running={running}>{schema === undefined ? t.validate.choose : others === 0 ? t.validate.addFiles : say(t.validate.ready, { count: others })}</FileBar>
        <p className="hint">{t.validate.local}</p>
      </section>
      {[...open].sort((a, b) => Number(b.id === schema) - Number(a.id === schema)).map((source) => (
        <JsonFile key={source.id} session={session as never} source={source} running={running}>
          <label className="tick" data-chosen={source.id === schema || undefined}>
            <input type="radio" name={name} disabled={running} checked={source.id === schema} onChange={() => session.edit({ schema: source.id })} />
            <span>{t.validate.isSchema}</span>
          </label>
        </JsonFile>
      ))}
    </>
  );
}

export function CompareJsonView({ session, state, running }: PanelProps<CompareJsonSettings>) {
  const { t } = useLanguage();
  const open = comparedFiles(state.sources.filter(isOpen), state.edits);
  return (
    <>
      <section className="listing panel">
        <FileBar session={session as never} state={state} running={running} full={state.sources.length >= 2}>{open.length < 2 ? t.compare.needsTwo : t.compare.both}</FileBar>
        {open.length === 2 && <div><button type="button" disabled={running} onClick={() => session.edit({ swapped: !state.edits.swapped })}>{t.compare.swap}</button></div>}
      </section>
      <div className="versus">
        {open.map((source, at) => (
          <JsonFile key={source.id} session={session as never} source={source} running={running}><p className="versus-side">{at === 0 ? t.compare.first : t.compare.second}</p></JsonFile>
        ))}
      </div>
    </>
  );
}

export function JsonTableView({ session, state, running }: PanelProps<JsonToCsvSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => {
        const { table } = source.facts.json;
        return (
          <JsonFile
            key={source.id}
            session={session as never}
            source={source}
            running={running}
            instead={table && table.total > 0 && (
              <>
                <p className="count">{say(t.tables.size, { rows: say(t.counts.rows, { count: table.total }), columns: say(t.counts.columns, { count: table.names.length }) })}</p>
                <div className="sheet" tabIndex={0} role="region" aria-label={say(t.tables.preview, { file: source.path })}>
                  <table>
                    <thead><tr>{table.names.map((name) => <th key={name} scope="col"><bdi>{name}</bdi></th>)}</tr></thead>
                    <tbody>{table.rows.map((row, at) => <tr key={at}>{table.names.map((name, column) => <td key={name} data-number={typeof row[column] === "number" || undefined}><bdi>{cellText(row[column]!)}</bdi></td>)}</tr>)}</tbody>
                  </table>
                </div>
                {table.total > table.rows.length && <p className="hint">{say(t.tables.moreRows, { count: table.total - table.rows.length })}</p>}
              </>
            )}
          />
        );
      })}
    </>
  );
}

/** The formatted text itself, ready to copy. */
export function FormatOutcome({ state }: OutcomeProps) {
  const { t, say } = useLanguage();
  const [output] = state.outputs;
  const content = output && state.results.get(output.id)?.content;
  const [text, setText] = useState("");
  useEffect(() => {
    let wanted = true;
    void content?.slice(0, 20_000).text().then((own) => wanted && setText(own));
    return () => void (wanted = false);
  }, [content]);
  if (!content || state.outputs.length !== 1) return null;
  return (
    <section className="listing panel" aria-labelledby="formatted-title">
      <div className="table-title">
        <h2 id="formatted-title"><bdi>{output.name}</bdi></h2>
        <CopyButton text={() => content.text()}>{t.json.copyAll}</CopyButton>
      </div>
      <Code text={text} label={say(t.tables.preview, { file: output.name })} />
    </section>
  );
}

export function ValidateOutcome({ state }: OutcomeProps) {
  const { t, say, number } = useLanguage();
  const checked = state.outputs.flatMap(({ id, sourceId }) => {
    const validation = state.results.get(id)?.validation;
    return validation ? [{ id, path: state.sources.find((source) => source.id === sourceId)?.path ?? "", ...validation }] : [];
  });
  const { items, more } = useShownItems(checked, 20);
  const rules: Record<string, string> = t.validate.rules;
  return (
    <>
      {items.map(({ id, path, valid, count, violations }) => (
        <section key={id} className="listing panel" data-valid={valid}>
          <h2><bdi>{path}</bdi></h2>
          <p className="verdict"><span className={valid ? "mark-checked" : "mark-failed"} />{valid ? t.validate.matches : say(t.validate.broken, { count })}</p>
          {violations.length > 0 && (
            <div className="sheet" tabIndex={0} role="region" aria-label={say(t.validate.problemsIn, { file: path })}>
              <table>
                <thead><tr><th scope="col">{t.validate.line}</th><th scope="col">{t.validate.where}</th><th scope="col">{t.validate.problem}</th></tr></thead>
                <tbody>
                  {violations.slice(0, 50).map(({ pointer, rule, expected, line }, at) => (
                    <tr key={at}><td data-number>{number(line)}</td><td><bdi dir="ltr">{pointer || "/"}</bdi></td><td className="wraps">{say(rules[rule] ?? t.validate.otherRule, { rule, expected: `\u2068${expected}\u2069` })}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {count > 50 && <p className="hint">{t.validate.limited}</p>}
        </section>
      ))}
      {more}
    </>
  );
}

const kinds = ["changed", "type", "onlyFirst", "onlySecond"] as const satisfies DiffKind[];

export function DifferenceOutcome({ state }: OutcomeProps) {
  const { t, say, number } = useLanguage();
  const facts = [...state.results.values()].find(({ difference }) => difference)?.difference;
  const { items, more } = useShownItems(facts?.differences ?? [], 30);
  if (!facts) return null;
  const same = kinds.every((kind) => facts.counts[kind] === 0);
  return (
    <section className="listing panel" aria-labelledby="difference-title">
      <h2 id="difference-title">{same ? t.difference.same : t.compare.summary}</h2>
      {!same && <dl className="tally">{kinds.map((kind) => <div key={kind} data-outcome={kind}><dt>{t.difference.kinds[kind]}</dt><dd>{number(facts.counts[kind])}</dd></div>)}</dl>}
      {items.length > 0 && (
        <div className="sheet" tabIndex={0} role="region" aria-label={t.compare.summary}>
          <table>
            <thead><tr><th scope="col">{t.validate.where}</th><th scope="col">{t.compare.result}</th><th scope="col">{t.compare.first}</th><th scope="col">{t.compare.second}</th></tr></thead>
            <tbody>
              {items.map(({ kind, path, from, to, fromType, toType }) => (
                <tr key={path} data-kind={kind}>
                  <td><bdi dir="ltr">{path || "/"}</bdi></td>
                  <td>{t.difference.kinds[kind]}{kind === "type" && <small>{say(t.difference.types, { from: t.json.types[fromType || "null"], to: t.json.types[toType || "null"] })}</small>}</td>
                  <td><bdi>{from}</bdi></td>
                  <td><bdi>{to}</bdi></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {more}
    </section>
  );
}
