"use client";
import { packLimits, type PackSnapshot } from "@ddotskit/tools/website-pack";
import { ChooseFiles } from "../components/choose-files.tsx";
import { useLanguage } from "../components/language.tsx";
import { getPackSession } from "./session.ts";

const limits = { megabytes: packLimits.maxBytesPerFile / 1e6, megapixels: packLimits.maxPixelsPerFile / 1e6 };

export function Problems({ pack }: { pack: PackSnapshot }) {
  const { t, say } = useLanguage();
  const session = getPackSession();
  const running = pack.job?.status === "running";
  if (pack.problems.length === 0) return null;
  return (
    <section className="problems" aria-labelledby="problems-title">
      <h2 id="problems-title">{t.problems.title}</h2>
      <ul>
        {pack.problems.map(({ sourceId, reason }) => (
          <li key={sourceId}>
            <p><span className="mark-failed" /><strong><bdi>{pack.sources.find(({ id }) => id === sourceId)?.file.name}</bdi></strong></p>
            <p>{say(t.problems.reasons[reason], limits)}</p>
            <div className="row">
              <ChooseFiles
                multiple={false}
                disabled={running}
                onFiles={(files) => {
                  session.remove([sourceId]);
                  void session.add(files);
                }}
              >
                {t.problems.replace}
              </ChooseFiles>
              <button type="button" disabled={running} onClick={() => session.remove([sourceId])}>{t.problems.skip}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
