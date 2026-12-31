"use client";
import { inOrder, pageNumberText, passwordFits, type PageNumbersSettings, type PicturesToPdfSettings } from "@ddotskit/tools/pdf";
import type { Source } from "@ddotskit/tools/runtime";
import { useId, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import { Tick } from "../settings/fields.tsx";
import type { PanelProps } from "../ui.ts";
import { useObjectUrl } from "../use-object-url.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";
import { PageThumb } from "./page-thumb.tsx";
import { PdfFiles, useOpenDocuments } from "./pdf.tsx";

const isReady = ({ state }: Source) => state === "ready";

export function PicturesToPdfView({ session, state, running }: PanelProps<PicturesToPdfSettings>) {
  const { t, say } = useLanguage();
  const [said, setSaid] = useState("");
  const pictures = inOrder(state.sources.filter(isReady), state.edits);
  const { items, more } = useShownItems(pictures, 48);
  const save = (next: readonly Source[]) => session.edit({ order: next.map(({ id }) => id) });
  function move(from: number, by: 1 | -1) {
    // Buttons at the ends stay focusable, so that the keyboard keeps its place.
    if (!pictures[from + by]) return;
    const next = [...pictures];
    [next[from], next[from + by]] = [next[from + by]!, next[from]!];
    save(next);
    setSaid(say(t.pdf.moved, { position: from + by + 1, total: next.length }));
  }
  return (
    <section className="listing panel">
      <FileBar session={session as never} state={state} running={running}>{say(t.counts.pages, { count: pictures.length })}</FileBar>
      {pictures.length > 1 && <div><button type="button" disabled={running} onClick={() => save([...pictures].sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true })))}>{t.paper.byName}</button></div>}
      <ol className="sheets">
        {items.map((source, at) => (
          <li key={source.id}>
            <PictureSheet source={source} settings={state.settings} />
            <strong>{at + 1}</strong>
            <span className="turn-name"><bdi>{source.path}</bdi></span>
            <div className="row">
              <button type="button" disabled={running} aria-disabled={at === 0} aria-label={say(t.paper.earlier, { file: source.path })} onClick={() => move(at, -1)}><Arrow back /></button>
              <button type="button" disabled={running} aria-disabled={at === pictures.length - 1} aria-label={say(t.paper.later, { file: source.path })} onClick={() => move(at, 1)}><Arrow /></button>
              <RemoveButton name={source.path} disabled={running} onRemove={() => session.remove([source.id])} />
            </div>
          </li>
        ))}
      </ol>
      {more}
      <p className="unseen" role="status">{said}</p>
    </section>
  );
}

const Arrow = ({ back = false }: { back?: boolean }) => <svg className="arrow" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d={back ? "M12 4l-6 6 6 6" : "M8 4l6 6-6 6"} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The page as it will be, with its margins. */
function PictureSheet({ source, settings: { paper, margin } }: { source: Source; settings: PicturesToPdfSettings }) {
  const url = useObjectUrl(source.file);
  const { width, height } = source.facts!.image!;
  const [short, long] = paper === "letter" ? [216, 279] : [210, 297];
  const wide = width > height;
  // One pixel is 0.75 points, or 0.2646 millimetres.
  const page = paper === "fit" ? [width * 0.2646 + 2 * margin, height * 0.2646 + 2 * margin] : wide ? [long, short] : [short, long];
  return (
    <span className="thumb">
      <span className="picture-sheet" style={{ aspectRatio: `${page[0]} / ${page[1]}`, width: `min(100%, ${(150 * page[0]!) / page[1]!}px)`, padding: `${(margin / page[0]!) * 100}%` }}>
        {url && <img src={url} alt="" loading="lazy" decoding="async" />}
      </span>
    </span>
  );
}

export function NumbersView({ session, state, running }: PanelProps<PageNumbersSettings>) {
  const ready = state.sources.filter(isReady);
  useOpenDocuments(state.sources);
  return (
    <>
      <PdfFiles session={session as never} state={state as never} running={running} />
      {ready.map((source) => <NumberedFile key={source.id} source={source} settings={state.settings} />)}
    </>
  );
}

function NumberedFile({ source, settings }: { source: Source; settings: PageNumbersSettings }) {
  const { t, say } = useLanguage();
  const pages = source.facts!.pdf!.pages;
  const { items, more } = useShownItems(pages.map((_, page) => page), 24);
  return (
    <section className="listing panel" aria-label={say(t.tables.preview, { file: source.path })}>
      <h2><bdi>{source.path}</bdi></h2>
      <ul className="pages">
        {items.map((page) => {
          const text = pageNumberText(page, pages.length, settings);
          return (
            <li key={page}>
              <PageThumb source={source} page={page}>{text !== undefined && <span className="page-number" data-place={settings.place} dir="ltr">{text}</span>}</PageThumb>
              {text === undefined && <small className="hint">{t.numbers.without}</small>}
            </li>
          );
        })}
      </ul>
      {more}
    </section>
  );
}

export function ProtectView({ session, state, running }: PanelProps<unknown>) {
  return (
    <>
      <PdfFiles session={session as never} state={state as never} running={running} protects />
      <PasswordForm value={state.edits.password ?? ""} disabled={running} onChange={(password) => session.edit({ password })} />
    </>
  );
}

function PasswordForm({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (password: string) => void }) {
  const { t } = useLanguage();
  const id = useId();
  const [first, setFirst] = useState(value);
  const [second, setSecond] = useState(value);
  const [visible, setVisible] = useState(false);
  const tooLong = !passwordFits(first);
  const type = (next: string, repeated: string) => {
    setFirst(next);
    setSecond(repeated);
    onChange(next === repeated && passwordFits(next) ? next : "");
  };
  const note = tooLong ? t.protect.long : first === "" ? t.protect.enter : second === "" ? t.protect.again : first !== second ? t.protect.different : first.length < 8 ? t.protect.short : t.protect.ready;
  const wrong = tooLong || (second !== "" && first !== second);
  // Browsers must not offer to save the password of a document.
  const field = { type: visible ? "text" : "password", dir: "ltr", autoComplete: "off", spellCheck: false, autoCapitalize: "off", "aria-describedby": `${id}-note`, disabled } as const;
  return (
    <section className="listing panel">
      <h2>{t.protect.title}</h2>
      <div className="password-pair">
        <div className="field"><label htmlFor={`${id}-1`}>{t.protect.first}</label><input id={`${id}-1`} {...field} value={first} onChange={(event) => type(event.target.value, second)} /></div>
        <div className="field"><label htmlFor={`${id}-2`}>{t.protect.second}</label><input id={`${id}-2`} {...field} aria-invalid={wrong} value={second} onChange={(event) => type(first, event.target.value)} /></div>
      </div>
      <Tick label={t.protect.show} checked={visible} onChange={setVisible} />
      <p id={`${id}-note`} role="status" className={wrong ? "error" : "verdict"}>{!wrong && value !== "" && <span className="mark-checked" />}{note}</p>
      <p className="warning">{t.protect.warning}</p>
    </section>
  );
}

export function UnlockView({ session, state, running }: PanelProps<unknown>) {
  const { t } = useLanguage();
  return (
    <>
      <PdfFiles session={session as never} state={state as never} running={running} />
      <p className="hint">{t.protect.own}</p>
    </>
  );
}
