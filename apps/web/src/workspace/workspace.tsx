"use client";
import type { AddedFile, Workflow } from "@ddotskit/tools/runtime";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ChooseFiles, DropAnywhere } from "../components/choose-files.tsx";
import { useLanguage } from "../components/language.tsx";
import type { Slug } from "../components/tool-cards.ts";
import { useStarted } from "../components/use-started.ts";
import { rememberTool, toggleFavourite, useShortcuts } from "../storage/shortcuts.ts";
import { loadSamples } from "./files.ts";
import { openFromAddress, openRecipes } from "./open-recipe.ts";
import { opens } from "./opens.ts";
import { PasteText } from "./paste-text.tsx";
import { Problems } from "./problems.tsx";
import { Results } from "./results.tsx";
import dynamic from "next/dynamic";
import { canProcessFiles, openSession } from "./session.ts";
import { SaveRecipe } from "./settings/save-recipe.tsx";
import { SourceList } from "./source-list.tsx";
import { useTake } from "./take.tsx";
import { toolUis } from "./tool-uis.ts";
import type { Shown } from "./ui.ts";

const never = () => () => undefined;

const loadContinueWith = () => import("./continue-with.tsx");
const ContinueWith = dynamic(() => loadContinueWith().then((part) => part.ContinueWith), { ssr: false });

export interface WorkspaceProps {
  slug: Slug;
}

/** The pages of one studio. */
export function familyWorkspace(tools: readonly unknown[]) {
  const bySlug = new Map((tools as Workflow[]).map((tool) => [tool.slug, tool]));
  return function FamilyWorkspace({ slug }: WorkspaceProps) {
    return <Workspace slug={slug} workflow={bySlug.get(slug)!} />;
  };
}

/** The page of every tool. What differs between tools is in `tool-uis.ts`. */
function Workspace({ slug, workflow }: WorkspaceProps & { workflow: Workflow }) {
  const { t, say } = useLanguage();
  const [{ session, subscribe }] = useState(() => openSession(workflow));
  const state = useSyncExternalStore(subscribe, session.getSnapshot, session.getSnapshot);
  const getRecipe = useCallback(() => openRecipes.get(slug), [slug]);
  const recipe = useSyncExternalStore(openRecipes.subscribe, getRecipe, () => undefined);
  const supported = useSyncExternalStore(never, canProcessFiles, () => true);
  const started = useStarted();
  const [editing, setEditing] = useState(false);
  const [chosen, setChosen] = useState<{ sourceId: string; outputId?: string }>();
  const [notice, setNotice] = useState<string>();

  const ui = toolUis[slug];
  const text = t.tools[slug];
  const words = t.work[ui.kind];
  const open = opens[ui.opens];
  const { accept } = open;
  const { job, outputs, results, sources } = state;
  const { limits } = session.workflow;
  // Files that only get a new name or place need no work before the export.
  const needsRun = ui.kind !== "files" || ui.opens === "archives";
  const running = job?.status === "running";
  const finished = job !== undefined && !running;
  const checking = sources.some((source) => source.state === "checking");
  const missing = outputs.filter(({ id }) => !results.has(id)).length;
  const readyCount = outputs.length - missing;
  const recipeName = recipe?.name ?? text.name;
  const take = useTake(ui, session, state, recipeName.trim() || text.name);

  useEffect(() => {
    const openLink = async () => {
      const opened = await openFromAddress(session, location.hash);
      if (!opened) return;
      history.replaceState(null, "", location.pathname);
      setNotice(opened === "failed" ? t.recipe.openFailed : say(t.recipe.opened, { name: opened.name }));
    };
    void openLink();
    addEventListener("hashchange", openLink);
    return () => removeEventListener("hashchange", openLink);
  }, [session, t, say]);

  const favourite = useShortcuts().favourites.includes(slug);
  const used = sources.length > 0 || state.canUndo;
  useEffect(() => {
    if (used) rememberTool(slug);
  }, [used, slug]);

  // Finished files exist only in this page, so leaving by accident would lose them.
  const unsaved = needsRun && (running || (readyCount > 0 && !take.taken));
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [unsaved]);

  // A failure here changes nothing. The part is asked for again when it is needed.
  useEffect(() => void ui.load?.().catch(() => undefined), [ui]);
  // Fetched as soon as files are open, so that nothing on the results page moves under the person's finger.
  const hasFiles = state.sources.length > 0;
  useEffect(() => void (hasFiles && loadContinueWith().catch(() => undefined)), [hasFiles]);

  const add = useCallback(
    (files: AddedFile[]) => {
      setNotice(undefined);
      void session.add(files);
    },
    [session],
  );
  const addSamples = () => loadSamples(ui.samples).then(add, () => setNotice(t.files.sampleFailed));
  const run = () => {
    setEditing(false);
    void session.run(ui.words?.(t));
  };

  if (needsRun && finished && !editing) {
    return (
      <>
        <DropAnywhere onFiles={add} />
        <Results key={job.id} ui={ui} accept={accept} session={session} state={state} take={take} onEdit={() => setEditing(true)} />
      </>
    );
  }

  const isReady = (source: (typeof sources)[number]) => source.state === "ready";
  const source = sources.find((source) => source.id === chosen?.sourceId && isReady(source)) ?? sources.find(isReady);
  const own = outputs.filter(({ sourceId }) => sourceId === source?.id);
  const shown: Shown = {
    source,
    // Shows the largest finished image until the person picks another one.
    output: own.find(({ id }) => id === chosen?.outputId) ?? own.findLast(({ id }) => results.has(id)) ?? (own.length === 1 ? own[0] : undefined),
    showOutput: (outputId) => setChosen({ outputId, sourceId: outputs.find(({ id }) => id === outputId)!.sourceId }),
  };
  const panel = { session, state, running, shown };
  const { View, Settings } = ui;
  const empty = sources.length === 0 && !ui.standalone;

  return (
    <div className="work">
      {!ui.standalone && <DropAnywhere disabled={running || !supported} onFiles={add} />}
      <div className="title-row">
        <h1>{text.name}</h1>
        <p className="local"><i />{t.work.local}</p>
        <button type="button" className="favourite" aria-pressed={favourite} disabled={!started} onClick={() => toggleFavourite(slug)}><i aria-hidden="true" />{t.work.favourite}</button>
        {(Settings || ui.kind === "documents") && !ui.fixed && (
          <div className="tools">
            <button type="button" disabled={running || !state.canUndo} onClick={() => session.undo()}>{t.work.undo}</button>
            <button type="button" disabled={running || !state.canRedo} onClick={() => session.redo()}>{t.work.redo}</button>
            <button type="button" disabled={running} onClick={() => session.resetToDefaults()}>{t.work.reset}</button>
          </div>
        )}
      </div>
      <div className="notices" role="status">{notice && <p className="notice">{notice}</p>}</div>
      <div className="bench" data-list={(!empty && ui.kind === "images") || undefined} data-settings={Settings !== undefined || undefined}>
        {!empty && ui.kind === "images" && <SourceList session={session} state={state} accept={accept} running={running} shownSource={source?.id} onShow={(sourceId) => setChosen({ sourceId })} />}
        <div className="view">
          {empty ? (
            <section className="empty panel">
              <span className="empty-dots" aria-hidden="true"><i /><i /><i /></span>
              <h2>{supported ? text.empty : t.work.unsupported}</h2>
              {supported && (
                <>
                  <div className="row">
                    <ChooseFiles className="primary" accept={accept} onFiles={add}>{t.files[open.choose]}</ChooseFiles>
                    {open.folder && <ChooseFiles folder onFiles={add}>{t.files.chooseFolder}</ChooseFiles>}
                  </div>
                  <p className="hint">{say(t.files.formats[open.formats], { pages: limits.maxPagesPerFile ?? 0, files: limits.maxFiles, megabytes: limits.maxBytesPerFile / 1e6 })}</p>
                  <button type="button" className="link" disabled={!started} onClick={() => void addSamples()}>{t.files.sample}</button>
                  {"paste" in open && <PasteText name={open.paste} disabled={!started} onFiles={add} />}
                </>
              )}
            </section>
          ) : (
            <>
              <View {...panel} />
              <Problems session={session} state={state} accept={accept} opens={ui.opens} />
              {!needsRun && !ui.standalone && <ContinueWith workflow={session.workflow} state={state} />}
            </>
          )}
        </div>
        {Settings && (
          <section className="settings panel" aria-labelledby="settings-title">
            <h2 id="settings-title">{t.recipe.settings}</h2>
            <fieldset disabled={running || !started}><Settings {...panel} /></fieldset>
            <SaveRecipe session={session} settings={state.settings} name={recipeName} id={recipe?.id} />
          </section>
        )}
      </div>
      {!empty && !ui.standalone && (
        <div className="actions">
          {!needsRun && take.note && <small role="status">{take.note}</small>}
          {running && <button type="button" onClick={() => session.cancel()}>{t.work.cancel}</button>}
          {running && ui.kind === "images" && (
            <button type="button" className="primary" disabled={readyCount === 0 || state.exporting} onClick={take.run}>
              {state.exporting ? t.work.preparing : say(words.exportReady, { count: readyCount })}
            </button>
          )}
          {!running && !needsRun && <button type="button" className="primary" disabled={take.disabled} onClick={take.run}>{take.label}</button>}
          {!running && needsRun && (missing > 0 || !finished) && (
            <button type="button" className="primary" disabled={checking || outputs.length === 0 || !supported || state.tooLarge} onClick={run}>{say(words.make, { count: missing })}</button>
          )}
          {needsRun && finished && missing === 0 && <button type="button" className="primary" onClick={() => setEditing(false)}>{t.work.results}</button>}
        </div>
      )}
    </div>
  );
}
