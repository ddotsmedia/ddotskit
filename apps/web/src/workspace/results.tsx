"use client";
import { outputStatus, type PackSnapshot } from "@ddotskit/tools/website-pack";
import { useEffect, useRef, useState } from "react";
import { ChooseFiles } from "../components/choose-files.tsx";
import { useLanguage } from "../components/language.tsx";
import { download } from "./files.ts";
import { Problems } from "./problems.tsx";
import { getPackSession } from "./session.ts";

const shownAtFirst = 5;

export interface ResultsProps {
  pack: PackSnapshot;
  exported: boolean;
  onExport: () => void;
  onEdit: () => void;
}

export function Results({ pack, exported, onExport, onEdit }: ResultsProps) {
  const { t, say, bytes } = useLanguage();
  const session = getPackSession();
  const [showAll, setShowAll] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // Screen readers continue from the outcome, not from the button that has gone.
  useEffect(() => heading.current?.focus(), []);

  const ready = pack.plan.outputs.flatMap((output) => {
    const content = pack.outputs.get(output.id);
    return content ? [{ output, content }] : [];
  });
  const missing = pack.plan.outputs.length - ready.length;
  const total = ready.reduce((sum, { content }) => sum + content.size, 0);
  const cancelled = pack.job?.status === "cancelled";
  const summary = [
    pack.problems.length > 0 && say(t.results.problems, { count: pack.problems.length }),
    cancelled && missing > 0 && t.results.cancelled,
  ].filter(Boolean);

  const exportButton = (
    <button type="button" className="primary" disabled={ready.length === 0 || pack.exporting} onClick={onExport}>
      {pack.exporting ? t.pack.preparing : t.results.export}
    </button>
  );

  return (
    <div className="done">
      <div className="outcome">
        <div className="mini-dots" aria-hidden="true">
          {pack.plan.outputs.map(({ id }) => <i key={id} data-status={outputStatus(pack, id)} />)}
        </div>
        <div>
          <h1 ref={heading} tabIndex={-1}>{ready.length > 0 ? say(t.results.ready, { count: ready.length }) : t.results.none}</h1>
          <p>{summary.length > 0 ? summary.join(" ") : t.results.allGood}</p>
        </div>
        <div className="take">
          {exportButton}
          <small role="status">{pack.exportFailed ? t.pack.exportFailed : exported ? t.results.exported : ready.length > 0 && say(t.results.manifest, { size: bytes(total) })}</small>
        </div>
      </div>
      <div className="report">
        {ready.length > 0 && (
          <section className="receipt panel">
            <h2>{t.results.receipt}</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.results.columns.file}</th>
                  <th scope="col">{t.results.columns.dimensions}</th>
                  <th scope="col">{t.results.columns.size}</th>
                  <th scope="col">{t.results.columns.check}</th>
                </tr>
              </thead>
              <tbody>
                {(showAll ? ready : ready.slice(0, shownAtFirst)).map(({ output, content }) => (
                  <tr key={output.id}>
                    <td><button type="button" className="link" aria-label={say(t.results.save, { file: output.name })} onClick={() => download(content, output.name)}><bdi>{output.name}</bdi></button></td>
                    <td><bdi dir="ltr">{output.width} × {output.height}</bdi></td>
                    <td>{bytes(content.size)}</td>
                    <td><span className="mark-checked" /><span className="check-text">{t.results.checked}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!showAll && ready.length > shownAtFirst && <button type="button" onClick={() => setShowAll(true)}>{say(t.results.showAll, { count: ready.length })}</button>}
          </section>
        )}
        <div className="aside">
          <Problems pack={pack} />
          {missing > 0 && (
            <button type="button" onClick={() => void session.run()}>
              {say(cancelled ? t.results.rest : t.results.retry, { count: missing })}
            </button>
          )}
          <section className="stack">
            <button type="button" onClick={onEdit}>{t.results.edit}</button>
            <ChooseFiles
              onFiles={(files) => {
                session.clear();
                void session.add(files);
              }}
            >
              {t.results.again}
            </ChooseFiles>
            <p className="hint">{t.results.againHint}</p>
          </section>
        </div>
      </div>
      <div className="actions small-only">{exportButton}</div>
    </div>
  );
}
