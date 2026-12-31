"use client";
import { outputStatus, type Snapshot } from "@ddotskit/tools/runtime";
import { DotMatrix, type DotRow, type DotStatus } from "@ddotskit/ui";
import { useMemo } from "react";
import { packSlug } from "../../components/tool-cards.ts";
import { useLanguage, type Language } from "../../components/language.tsx";
import { Preview } from "../preview.tsx";
import type { PanelProps } from "../ui.ts";

const statuses: DotStatus[] = ["waiting", "running", "checked", "failed", "cancelled"];

/** The website image pack has a row for each width. Other tools make one image from each picture. */
function dotRows(state: Snapshot<unknown>, byWidth: boolean, { t, say }: Language): DotRow[] {
  const names = new Map(state.sources.map(({ id, file }) => [id, file.name]));
  const rows = new Map<string, DotRow["dots"][number][]>();
  for (const { id, sourceId, width } of state.outputs) {
    const key = byWidth ? String(width) : "all";
    const dots = rows.get(key) ?? [];
    dots.push({ id, label: say(t.work.output, { file: names.get(sourceId) ?? "", width: String(width) }), status: outputStatus(state, id) });
    rows.set(key, dots);
  }
  return [...rows]
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([key, dots]) => ({ id: key, label: byWidth ? say(t.work.pixels, { count: key }) : t.work.matrix, dots }));
}

export function Dots({ session, state, running, shown }: PanelProps<unknown>) {
  const language = useLanguage();
  const { t, say } = language;
  const byWidth = session.workflow.slug === packSlug;
  const rows = useMemo(() => dotRows(state, byWidth, language), [state, byWidth, language]);
  const { outputs, results, sources, memory } = state;
  const ready = outputs.filter(({ id }) => results.has(id)).length;
  const progress = running
    ? say(t.work.progress, { done: ready, total: outputs.length })
    : sources.some((source) => source.state === "checking")
      ? t.work.checking
      : say(t.work.plan, { photographs: say(t.counts.photographs, { count: new Set(outputs.map(({ sourceId }) => sourceId)).size }), images: say(t.counts.images, { count: outputs.length }) });
  const present = new Set(rows.flatMap((row) => row.dots.map((dot) => dot.status)));
  return (
    <section className="matrix panel">
      <p className="count" data-testid="progress">{progress}</p>
      {rows.length > 0 && (
        <>
          <DotMatrix label={t.work.matrix} rows={rows} statusLabels={t.work.status} {...(shown.output && { selectedId: shown.output.id })} onSelect={shown.showOutput} />
          <p className="key" aria-hidden="true">
            {statuses.filter((status) => present.has(status)).map((status) => <span key={status}><i data-status={status} />{t.work.legend[status]}</span>)}
          </p>
        </>
      )}
      {memory.workers === 1 && memory.peakBytes > 150_000_000 && <p className="hint">{t.work.heavy}</p>}
    </section>
  );
}

export function PicturesView<Settings>(props: PanelProps<Settings>) {
  const { state, shown } = props;
  return (
    <>
      <Dots {...(props as unknown as PanelProps<unknown>)} />
      <Preview source={shown.source} output={shown.output} content={shown.output && state.results.get(shown.output.id)?.content} />
    </>
  );
}
