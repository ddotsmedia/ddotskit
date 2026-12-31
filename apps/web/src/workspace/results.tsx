"use client";
import { outputStatus, type Session, type Snapshot } from "@ddotskit/tools/runtime";
import { useEffect, useRef, useState } from "react";
import { ChooseFiles } from "../components/choose-files.tsx";
import { useLanguage } from "../components/language.tsx";
import dynamic from "next/dynamic";
import { download, lastPart } from "./files.ts";
import { Problems } from "./problems.tsx";
import type { Take } from "./take.tsx";
import type { ToolUi } from "./ui.ts";

const ContinueWith = dynamic(() => import("./continue-with.tsx").then((part) => part.ContinueWith), { ssr: false });

const shownAtFirst = 5;

export interface ResultsProps {
  ui: ToolUi;
  accept: string | undefined;
  session: Session<unknown>;
  state: Snapshot<unknown>;
  take: Take;
  onEdit: () => void;
}

export function Results({ ui, accept, session, state, take, onEdit }: ResultsProps) {
  const { t, say, bytes } = useLanguage();
  const words = t.work[ui.kind];
  const { Outcome } = ui;
  const [showAll, setShowAll] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // Screen readers continue from the outcome, not from the button that has gone.
  useEffect(() => heading.current?.focus(), []);

  const ready = state.outputs.flatMap((output) => {
    const result = state.results.get(output.id);
    return result ? [{ output, result }] : [];
  });
  const missing = state.outputs.length - ready.length;
  const cancelled = state.job?.status === "cancelled";
  const overLimit = ready.filter(({ result }) => result.note === "over-limit").length;
  const { kilobytes } = state.settings as { kilobytes?: number };
  const summary = [
    state.problems.length > 0 && say(t.results.problems, { count: state.problems.length }),
    overLimit > 0 && kilobytes && say(t.compress.missed, { count: overLimit, limit: bytes(kilobytes * 1000) }),
    cancelled && missing > 0 && t.results.cancelled,
  ].filter(Boolean);
  const takeButton = <button type="button" className="primary" disabled={take.disabled} onClick={take.run}>{take.label}</button>;

  return (
    <div className="done">
      <div className="outcome">
        <div className="mini-dots" aria-hidden="true">
          {state.outputs.slice(0, 200).map(({ id }) => <i key={id} data-status={outputStatus(state, id)} />)}
        </div>
        <div>
          <h1 ref={heading} tabIndex={-1}>{ready.length > 0 ? say(words.ready, { count: ready.length }) : words.none}</h1>
          <p>{summary.length > 0 ? summary.join(" ") : t.results.allGood}</p>
        </div>
        <div className="take">
          {takeButton}
          <small role="status">{take.note}</small>
        </div>
      </div>
      <div className="report">
        <div className="found">
        {Outcome && <Outcome state={state} />}
        {ready.length > 0 && (
          <section className="receipt panel">
            <h2>{t.results.receipt}</h2>
            <table data-kind={ui.kind}>
              <thead>
                <tr>
                  <th scope="col">{t.results.columns.file}</th>
                  {ui.kind === "images" && <th scope="col">{t.results.columns.dimensions}</th>}
                  <th scope="col">{t.results.columns.size}</th>
                  <th scope="col">{t.results.columns.check}</th>
                </tr>
              </thead>
              <tbody>
                {(showAll ? ready : ready.slice(0, shownAtFirst)).map(({ output, result }) => (
                  <tr key={output.id}>
                    <td><button type="button" className="link" aria-label={say(t.results.save, { file: output.name })} onClick={() => download(result.content, lastPart(output.name))}><bdi>{output.name}</bdi></button></td>
                    {ui.kind === "images" && <td><bdi dir="ltr">{result.width} × {result.height}</bdi></td>}
                    <td>{bytes(result.content.size)}</td>
                    <td>
                      {result.note === "over-limit" ? (
                        <><span className="mark-failed" /><span className="check-text" data-over>{t.compress.over}</span></>
                      ) : (
                        <><span className="mark-checked" /><span className="check-text">{words.checked}</span></>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!showAll && ready.length > shownAtFirst && <button type="button" onClick={() => setShowAll(true)}>{say(t.results.showAll, { count: ready.length })}</button>}
          </section>
        )}
        </div>
        <div className="aside">
          <ContinueWith workflow={session.workflow} state={state} />
          <Problems session={session} state={state} accept={accept} opens={ui.opens} />
          {missing > 0 && (
            <button type="button" onClick={() => void session.run(ui.words?.(t))}>
              {say(cancelled ? words.rest : words.retry, { count: missing })}
            </button>
          )}
          <section className="stack">
            <button type="button" onClick={onEdit}>{t.results.edit}</button>
            <ChooseFiles
              accept={accept}
              onFiles={(files) => {
                session.clear();
                void session.add(files);
              }}
            >
              {words.again}
            </ChooseFiles>
            <p className="hint">{t.results.againHint}</p>
          </section>
        </div>
      </div>
      <div className="actions small-only">{takeButton}</div>
    </div>
  );
}
