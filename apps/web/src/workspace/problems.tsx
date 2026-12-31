"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { ChooseFiles } from "../components/choose-files.tsx";
import { useId, useState } from "react";
import { useLanguage } from "../components/language.tsx";
import type { Opens } from "./opens.ts";
import { useShownItems } from "./views/file-bar.tsx";

/** The same reason reads differently for a picture, a ZIP, a PDF and a table. */
const families = { photographs: "photographs", files: "photographs", archives: "archives", pdfs: "pdfs", onePdf: "pdfs", csv: "csv", workbooks: "workbooks", tables: "tables", twoTables: "tables", json: "json", jsonAndSchema: "json", twoJson: "json", onePicture: "photographs" } as const satisfies Record<Opens, string>;

export function Problems({ session, state, accept, opens }: { session: Session<unknown>; state: Snapshot<unknown>; accept: string | undefined; opens: Opens }) {
  const { t, say, bytes } = useLanguage();
  const { items, more } = useShownItems(state.problems);
  const { maxBytesPerFile, maxPixelsPerFile = 0, maxTotalBytes = 0, maxEntries = 0, maxPagesPerFile = 0, maxCells = 0 } = session.workflow.limits;
  const values = { megabytes: maxBytesPerFile / 1e6, megapixels: maxPixelsPerFile / 1e6, total: bytes(maxTotalBytes), entries: maxEntries, pages: maxPagesPerFile, cells: maxCells };
  const running = state.job?.status === "running";
  const reasons = { ...t.problems.reasons, ...t.problems.special[families[opens]] };
  if (items.length === 0) return null;
  return (
    <section className="problems" aria-labelledby="problems-title">
      <h2 id="problems-title">{t.problems.title}</h2>
      <ul>
        {items.map(({ sourceId, reason, entry }) => {
          const path = state.sources.find(({ id }) => id === sourceId)?.path ?? "";
          return (
            <li key={`${sourceId}:${entry}`}>
              <p><span className="mark-failed" /><strong><bdi>{entry ?? path}</bdi></strong></p>
              {entry !== undefined && <p className="hint">{say(t.problems.inside, { archive: `\u2068${path}\u2069` })}</p>}
              <p>{say(reasons[reason], values)}</p>
              {(reason === "locked" || reason === "wrong-password") && <Unlock disabled={running} onPassword={(password) => void session.unlock(sourceId, password)} />}
              {entry === undefined && (
                <div className="row">
                  <ChooseFiles
                    multiple={false}
                    disabled={running}
                    accept={accept}
                    onFiles={(files) => {
                      session.remove([sourceId]);
                      void session.add(files);
                    }}
                  >
                    {t.problems.replace}
                  </ChooseFiles>
                  <button type="button" disabled={running} onClick={() => session.remove([sourceId])}>{t.problems.skip}</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {more}
    </section>
  );
}

function Unlock({ disabled, onPassword }: { disabled: boolean; onPassword: (password: string) => void }) {
  const { t } = useLanguage();
  const id = useId();
  const [password, setPassword] = useState("");
  return (
    <form
      className="unlock"
      onSubmit={(event) => {
        event.preventDefault();
        onPassword(password);
        setPassword("");
      }}
    >
      <label htmlFor={id}>{t.pdf.password}</label>
      <div>
        {/* Browsers must not offer to save the password of a document. */}
        <input id={id} type="password" dir="ltr" autoComplete="off" aria-describedby={`${id}-note`} value={password} onChange={(event) => setPassword(event.target.value)} />
        <button type="submit" disabled={disabled || password === ""}>{t.pdf.unlock}</button>
      </div>
      <p className="hint" id={`${id}-note`}>{t.pdf.passwordHint}</p>
    </form>
  );
}
