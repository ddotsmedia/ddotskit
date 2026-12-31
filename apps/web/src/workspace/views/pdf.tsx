"use client";
import { boardPages, keepsDocument, movePages, type SplitSettings } from "@ddotskit/tools/pdf";
import type { PageRef, Snapshot, Source } from "@ddotskit/tools/runtime";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useLanguage } from "../../components/language.tsx";
import { keepOnly } from "../pdf-pages.ts";
import type { PanelProps } from "../ui.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";
import { PageThumb } from "./page-thumb.tsx";

const isReady = ({ state }: Source) => state === "ready";
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** A short name for a file, shown on each of its pages. */
const markOf = (at: number) => letters[at] ?? String(at + 1);
const same = (a: PageRef, b: PageRef) => a.source === b.source && a.page === b.page;

export function useOpenDocuments(sources: readonly Source[]) {
  useEffect(() => keepOnly(sources.map(({ file }) => file)), [sources]);
  useEffect(() => () => keepOnly([]), []);
}

export function PdfFiles({ session, state, running, protects = false, onSelect }: Pick<PanelProps<never>, "session" | "state" | "running"> & { protects?: boolean; onSelect?: (sourceId: string) => void }) {
  const { t, say } = useLanguage();
  const ready = state.sources.filter(isReady);
  const pages = ready.reduce((sum, { facts }) => sum + facts!.pdf!.pages.length, 0);
  return (
    <section className="listing panel">
      <FileBar session={session} state={state} running={running}>{say(t.pdf.total, { files: say(t.counts.files, { count: ready.length }), pages: say(t.counts.pages, { count: pages }) })}</FileBar>
      <ul className="entries">
        {ready.map((source, at) => (
          <li key={source.id}>
            <span className="file-mark" aria-hidden="true">{markOf(at)}</span>
            <bdi className="path">{source.path}</bdi>
            <span>{say(t.counts.pages, { count: source.facts!.pdf!.pages.length })}</span>
            {onSelect && <button type="button" className="quiet" disabled={running} aria-label={say(t.pdf.selectFile, { file: source.path })} onClick={() => onSelect(source.id)}>{t.pdf.select}</button>}
            <RemoveButton name={source.path} disabled={running} onRemove={() => session.remove([source.id])} />
          </li>
        ))}
      </ul>
      <Losses state={state} protects={protects} />
    </section>
  );
}

/** What a new copy cannot carry over. Said before anything is made. */
function Losses({ state, protects }: { state: Snapshot<unknown>; protects: boolean }) {
  const { t, say } = useLanguage();
  const lines = state.sources.filter(isReady).flatMap((source) => {
    const facts = source.facts!.pdf!;
    const outputs = state.outputs.filter(({ inputs = [] }) => inputs.includes(source.id));
    const file = `\u2068${source.path}\u2069`;
    return [
      facts.signed && say(t.pdf.signed, { file }),
      facts.secured && !protects && say(t.pdf.secured, { file }),
      facts.form && outputs.some((output) => !keepsDocument(output, facts.pages.length)) && say(t.pdf.form, { file }),
    ].filter((line) => line !== false);
  });
  if (lines.length === 0) return null;
  return <ul className="warning stack">{lines.map((line) => <li key={line}>{line}</li>)}</ul>;
}

export function BoardView({ session, state, running }: PanelProps<unknown>) {
  const { t, say } = useLanguage();
  // Turning pages must not move or drop any.
  const arranges = session.workflow.slug !== "rotate-pdf";
  const sources = state.sources.filter(isReady);
  useOpenDocuments(state.sources);
  const pages = useMemo(() => boardPages(state.sources.filter(isReady).map(({ id, facts }) => ({ id, ...(facts?.pdf && { pdf: facts.pdf }) })), state.edits.board), [state.sources, state.edits.board]);
  const [selected, setSelected] = useState<readonly PageRef[]>([]);
  const [drag, setDrag] = useState<{ page: PageRef; x: number; y: number; moving: boolean; before?: number }>();
  const [said, setSaid] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const { items, more } = useShownItems(pages);
  const isChosen = (page: PageRef) => selected.some((other) => same(other, page));
  const chosen = new Set(pages.filter(isChosen));
  const numberOf = (page: PageRef) => pages.findIndex((other) => same(other, page)) + 1;
  const nameOf = (page: PageRef) => sources.find(({ id }) => id === page.source)!.path;

  const save = (next: readonly PageRef[]) => session.edit({ board: { seen: state.sources.filter(isReady).map(({ id }) => id), pages: [...next] } });
  function move(which: ReadonlySet<PageRef>, to: "earlier" | "later" | number) {
    if (which.size === 0 || !arranges) return;
    const next = movePages(pages, which, to);
    save(next);
    const [first] = which;
    setSaid(say(t.pdf.moved, { position: next.indexOf(first!) + 1, total: next.length }));
  }
  function turn(which: ReadonlySet<PageRef>, by: 90 | -90) {
    if (which.size === 0) return;
    save(pages.map((page) => (which.has(page) ? { ...page, turn: (page.turn + by + 360) % 360 } : page)));
    setSaid(say(by > 0 ? t.pdf.turnedRight : t.pdf.turnedLeft, { count: which.size }));
  }
  function drop(which: ReadonlySet<PageRef>) {
    if (which.size === 0 || !arranges) return;
    save(pages.filter((page) => !which.has(page)));
    setSelected([]);
    setSaid(say(t.pdf.dropped, { count: which.size }));
  }

  function press(event: KeyboardEvent, page: PageRef) {
    const forward = (event.key === "ArrowRight") !== (document.dir === "rtl") || event.key === "ArrowDown";
    const which = chosen.has(page) ? chosen : new Set([page]);
    if (/^Arrow/.test(event.key)) {
      if (event.altKey) move(which, forward ? "later" : "earlier");
      else {
        const buttons = [...list.current!.querySelectorAll<HTMLElement>("button")];
        buttons[buttons.indexOf(event.currentTarget as HTMLElement) + (forward ? 1 : -1)]?.focus();
      }
    } else if (event.key === "Delete" || event.key === "Backspace") drop(which);
    else return;
    event.preventDefault();
  }

  function start(event: PointerEvent<HTMLElement>, page: PageRef) {
    // Touch scrolls the page, except on the grip.
    if (!arranges || running || event.button !== 0 || (event.pointerType === "touch" && !(event.target as Element).closest(".grip"))) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ page, x: event.clientX, y: event.clientY, moving: false });
  }
  const placeUnder = (event: PointerEvent): number | undefined => {
    const card = document.elementsFromPoint(event.clientX, event.clientY).map((element) => element.closest<HTMLElement>("[data-at]")).find(Boolean);
    if (!card) return undefined;
    const { left, width } = card.getBoundingClientRect();
    const isSecondHalf = event.clientX > left + width / 2 !== (document.dir === "rtl");
    return Number(card.dataset.at) + (isSecondHalf ? 1 : 0);
  };
  function follow(event: PointerEvent) {
    if (!drag) return;
    const moving = drag.moving || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6;
    if (!moving) return;
    const before = placeUnder(event) ?? drag.before;
    setDrag({ ...drag, moving, ...(before !== undefined && { before }) });
  }
  function finish(event: PointerEvent, page: PageRef) {
    if (!drag) return;
    const moving = drag.moving || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6;
    const before = placeUnder(event) ?? drag.before;
    if (moving && before !== undefined) move(chosen.has(page) ? chosen : new Set([page]), before);
    // The click that follows would otherwise select the page. Clearing waits until it has passed.
    if (moving) setTimeout(() => setDrag(undefined));
    else setDrag(undefined);
  }
  const toggle = (page: PageRef) => setSelected(isChosen(page) ? selected.filter((other) => !same(other, page)) : [...selected, page]);
  const allChosen = chosen.size === pages.length;

  return (
    <>
      <PdfFiles session={session as never} state={state as never} running={running} {...(sources.length > 1 && { onSelect: (id: string) => setSelected(pages.filter(({ source }) => source === id)) })} />
      {pages.length > 0 && (
        <section className="board panel" aria-labelledby="board-title">
          <div className="board-bar">
            <h2 id="board-title">{chosen.size > 0 ? say(t.pdf.selected, { count: chosen.size }) : t.pdf.pages}</h2>
            <div className="row" role="group" aria-label={t.pdf.actions}>
              <button type="button" disabled={running} onClick={() => setSelected(allChosen ? [] : pages)}>{allChosen ? t.extract.none : t.extract.all}</button>
              <button type="button" disabled={running || chosen.size === 0} onClick={() => turn(chosen, -90)}>{t.pdf.left}</button>
              <button type="button" disabled={running || chosen.size === 0} onClick={() => turn(chosen, 90)}>{t.pdf.right}</button>
              {arranges && (
                <>
                  <button type="button" disabled={running || chosen.size === 0} onClick={() => move(chosen, "earlier")}>{t.pdf.earlier}</button>
                  <button type="button" disabled={running || chosen.size === 0} onClick={() => move(chosen, "later")}>{t.pdf.later}</button>
                  <button type="button" disabled={running || chosen.size === 0 || allChosen} onClick={() => drop(chosen)}>{t.pdf.drop}</button>
                </>
              )}
            </div>
          </div>
          <p className="hint" id="board-keys">{arranges ? t.pdf.keys : t.pdf.turnKeys}</p>
          <ul ref={list} className="pages" data-dragging={drag?.moving || undefined}>
            {items.map((page, at) => {
              const source = sources.findIndex(({ id }) => id === page.source);
              const lifted = drag?.moving && (same(drag.page, page) || (chosen.has(page) && isChosen(drag.page)));
              return (
                <li key={`${page.source}-${page.page}`} data-at={at} data-before={(drag?.moving && drag.before === at) || undefined} data-after={(drag?.moving && drag.before === pages.length && at === pages.length - 1) || undefined} data-lifted={lifted || undefined}>
                  <button
                    type="button"
                    aria-pressed={isChosen(page)}
                    aria-describedby="board-keys"
                    aria-label={(sources.length > 1 ? `${markOf(source)} ${page.page + 1}. ` : "") + say(page.turn ? t.pdf.pageTurned : t.pdf.page, { position: numberOf(page), file: nameOf(page), page: page.page + 1, turn: page.turn })}
                    disabled={running}
                    onClick={() => !drag?.moving && toggle(page)}
                    onKeyDown={(event) => press(event, page)}
                    onPointerDown={(event) => start(event, page)}
                    onPointerMove={follow}
                    onPointerUp={(event) => finish(event, page)}
                    onPointerCancel={() => setDrag(undefined)}
                  >
                    <PageThumb source={sources[source]!} page={page.page} turn={page.turn} />
                    <span className="page-label" aria-hidden="true">
                      {sources.length > 1 && <><span className="file-mark">{markOf(source)}</span>{" "}</>}
                      <strong>{page.page + 1}</strong>
                      {arranges && <span className="grip"><i /><i /><i /><i /><i /><i /></span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {more}
          <p className="unseen" role="status">{said}</p>
        </section>
      )}
    </>
  );
}

const shownPages = 6;

export function SplitView({ session, state, running }: PanelProps<SplitSettings>) {
  const { t, say, number } = useLanguage();
  useOpenDocuments(state.sources);
  const { items, more } = useShownItems(state.outputs);
  const sources = new Map(state.sources.map((source) => [source.id, source]));
  return (
    <>
      <PdfFiles session={session as never} state={state as never} running={running} />
      {items.length > 0 && (
        <ul className="parts" aria-label={t.split.parts}>
          {items.map(({ id, sourceId, name, task }) => {
            const pages = task?.kind === "pdf" ? task.pages : [];
            const source = sources.get(sourceId)!;
            return (
              <li key={id} className="panel">
                <h2><bdi>{name}</bdi></h2>
                <p className="hint">{say(t.counts.pages, { count: pages.length })}</p>
                <div className="part-pages" aria-hidden="true">
                  {pages.slice(0, shownPages).map(({ page }) => <span key={page}><PageThumb source={source} page={page} /><small>{number(page + 1)}</small></span>)}
                  {pages.length > shownPages && <span className="part-more">+{number(pages.length - shownPages)}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {more}
    </>
  );
}
