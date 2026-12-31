"use client";
import { outputStatus, packLimits, type PackSnapshot } from "@ddotskit/tools/website-pack";
import { DotMatrix, type DotRow, type DotStatus } from "@ddotskit/ui";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChooseFiles, DropAnywhere } from "../components/choose-files.tsx";
import { useLanguage, type Language } from "../components/language.tsx";
import { download } from "./files.ts";
import { openFromAddress, openRecipe } from "./open-recipe.ts";
import { Preview } from "./preview.tsx";
import { Problems } from "./problems.tsx";
import { RecipeSettings } from "./recipe-settings.tsx";
import { Results } from "./results.tsx";
import { canProcessImages } from "./session.ts";
import { SourceList } from "./source-list.tsx";
import { usePack } from "./use-pack.ts";

const statuses: DotStatus[] = ["waiting", "running", "checked", "failed", "cancelled"];
const never = () => () => undefined;

function dotRows(pack: PackSnapshot, { t, say }: Language): DotRow[] {
  const fileNames = new Map(pack.sources.map(({ id, file }) => [id, file.name]));
  return [...pack.settings.widths]
    .sort((a, b) => a - b)
    .map((width) => ({
      id: String(width),
      label: say(t.pack.pixels, { count: String(width) }),
      dots: pack.plan.outputs
        .filter((output) => output.width === width)
        .map(({ id, sourceId }) => ({ id, label: say(t.pack.output, { file: fileNames.get(sourceId) ?? "", width: String(width) }), status: outputStatus(pack, id) })),
    }))
    .filter((row) => row.dots.length > 0);
}

export function Workspace() {
  const language = useLanguage();
  const { t, say } = language;
  const { session, pack } = usePack();
  const recipe = useSyncExternalStore(openRecipe.subscribe, openRecipe.get, () => undefined);
  const supported = useSyncExternalStore(never, canProcessImages, () => true);
  const [editing, setEditing] = useState(false);
  const [chosen, setChosen] = useState<{ sourceId: string; outputId?: string }>();
  const [exportedJob, setExportedJob] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const { job, plan, outputs, sources } = pack;
  const running = job?.status === "running";
  const finished = job !== undefined && !running;
  const checking = sources.some(({ state }) => state === "checking");
  const missing = plan.outputs.filter(({ id }) => !outputs.has(id)).length;
  const readyCount = plan.outputs.length - missing;
  const exported = exportedJob !== undefined && exportedJob === job?.id;
  const recipeName = recipe?.name ?? t.pack.title;

  useEffect(() => {
    const open = async () => {
      const opened = await openFromAddress(location.hash);
      if (!opened) return;
      history.replaceState(null, "", location.pathname);
      setNotice(opened === "failed" ? t.recipe.openFailed : say(t.recipe.opened, { name: opened.name }));
    };
    void open();
    addEventListener("hashchange", open);
    return () => removeEventListener("hashchange", open);
  }, [t, say]);

  // Finished images exist only in this page, so leaving by accident would lose them.
  const unsaved = running || (readyCount > 0 && !exported);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const add = useCallback(
    (files: File[]) => {
      setNotice(undefined);
      void session.add(files);
    },
    [session],
  );
  const run = () => {
    setEditing(false);
    void session.run();
  };
  const exportZip = async () => {
    const id = job?.id;
    const archive = await session.export(recipeName.trim() || t.pack.title);
    if (!archive) return;
    download(archive, "website-images.zip");
    if (session.getSnapshot().job?.status !== "running") setExportedJob(id);
  };

  const rows = useMemo(() => dotRows(pack, language), [pack, language]);
  const isReady = ({ state }: { state: string }) => state === "ready";
  const shownSource = sources.find((source) => source.id === chosen?.sourceId && isReady(source)) ?? sources.find(isReady);
  // Shows the largest finished image until the person picks another one.
  const shownOutput = plan.outputs.find(({ id }) => id === chosen?.outputId) ?? plan.outputs.findLast(({ id, sourceId }) => sourceId === shownSource?.id && outputs.has(id));

  if (finished && !editing) {
    return (
      <>
        <DropAnywhere onFiles={add} />
        <Results key={job.id} pack={pack} exported={exported} onExport={() => void exportZip()} onEdit={() => setEditing(true)} />
      </>
    );
  }

  const progress = running
    ? say(t.pack.progress, { done: readyCount, total: plan.outputs.length })
    : checking
      ? t.pack.checking
      : say(t.pack.plan, { photographs: say(t.photographs, { count: new Set(plan.outputs.map(({ sourceId }) => sourceId)).size }), images: say(t.images, { count: plan.outputs.length }) });
  const present = new Set(rows.flatMap((row) => row.dots.map((dot) => dot.status)));

  return (
    <div className="work">
      <DropAnywhere disabled={running || !supported} onFiles={add} />
      <div className="title-row">
        <h1>{t.pack.title}</h1>
        <p className="local"><i />{t.pack.local}</p>
        <div className="tools">
          <button type="button" disabled={running || !pack.canUndo} onClick={() => session.undo()}>{t.pack.undo}</button>
          <button type="button" disabled={running} onClick={() => session.resetToDefaults()}>{t.pack.reset}</button>
        </div>
      </div>
      <div className="notices" role="status">{notice && <p className="notice">{notice}</p>}</div>
      <div className="bench" data-empty={sources.length === 0 || undefined}>
        {sources.length > 0 && <SourceList pack={pack} running={running} shownSource={shownSource?.id} onShow={(sourceId) => setChosen({ sourceId })} />}
        <div className="view">
          {sources.length === 0 ? (
            <section className="empty panel">
              <span className="empty-dots" aria-hidden="true"><i /><i /><i /></span>
              <h2>{supported ? t.pack.empty : t.pack.unsupported}</h2>
              {supported && <ChooseFiles className="primary" onFiles={add}>{t.files.choose}</ChooseFiles>}
              {supported && <p className="hint">{say(t.files.formats, { files: packLimits.maxFiles, megabytes: packLimits.maxBytesPerFile / 1e6 })}</p>}
            </section>
          ) : (
            <>
              <section className="matrix panel">
                <p className="count" data-testid="progress">{progress}</p>
                {rows.length > 0 && (
                  <>
                    <DotMatrix
                      label={t.pack.matrix}
                      rows={rows}
                      statusLabels={t.pack.status}
                      {...(shownOutput && { selectedId: shownOutput.id })}
                      onSelect={(outputId) => setChosen({ outputId, sourceId: plan.outputs.find(({ id }) => id === outputId)!.sourceId })}
                    />
                    <p className="key" aria-hidden="true">
                      {statuses.filter((status) => present.has(status)).map((status) => <span key={status}><i data-status={status} />{t.pack.legend[status]}</span>)}
                    </p>
                  </>
                )}
                {pack.memory.workers === 1 && pack.memory.peakBytes > 150_000_000 && <p className="hint">{t.pack.heavy}</p>}
              </section>
              <Preview source={shownSource} output={shownOutput} content={shownOutput && outputs.get(shownOutput.id)} />
              <Problems pack={pack} />
            </>
          )}
        </div>
        <RecipeSettings pack={pack} running={running} name={recipeName} id={recipe?.id} />
      </div>
      {sources.length > 0 && (
        <div className="actions">
          {running && <button type="button" onClick={() => session.cancel()}>{t.pack.cancel}</button>}
          {running ? (
            <button type="button" className="primary" disabled={readyCount === 0 || pack.exporting} onClick={() => void exportZip()}>
              {pack.exporting ? t.pack.preparing : say(t.pack.exportReady, { count: readyCount })}
            </button>
          ) : missing > 0 || !finished ? (
            <button type="button" className="primary" disabled={checking || plan.outputs.length === 0 || !supported} onClick={run}>{say(t.pack.make, { count: missing })}</button>
          ) : (
            <button type="button" className="primary" onClick={() => setEditing(false)}>{t.pack.results}</button>
          )}
        </div>
      )}
    </div>
  );
}
