"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { ChooseFiles } from "../components/choose-files.tsx";
import { useLanguage } from "../components/language.tsx";
import { useShownItems } from "./views/file-bar.tsx";

export function Problems({ session, state, accept, archives }: { session: Session<unknown>; state: Snapshot<unknown>; accept: string | undefined; archives: boolean }) {
  const { t, say, bytes } = useLanguage();
  const { items, more } = useShownItems(state.problems);
  const { maxBytesPerFile, maxPixelsPerFile = 0, maxTotalBytes = 0, maxEntries = 0 } = session.workflow.limits;
  const values = { megabytes: maxBytesPerFile / 1e6, megapixels: maxPixelsPerFile / 1e6, total: bytes(maxTotalBytes), entries: maxEntries };
  const running = state.job?.status === "running";
  const reasons = { ...t.problems.reasons, ...(archives && t.problems.archives) };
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
