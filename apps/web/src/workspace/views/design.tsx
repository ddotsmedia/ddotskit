"use client";
import type { Snapshot, Source } from "@ddotskit/tools/runtime";
import {
  checkContrast, contrastText, frameArea, frameOf, hslText, maskablePadding, maxZoom, middle, moveFrame, paletteText, rgbText, safeAreaOf, socialSizeIds, socialSizes,
  type ContrastSettings, type FaviconSettings, type PaletteSettings, type SocialSettings, type SocialSize,
} from "@ddotskit/tools/design";
import { useId, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { useLanguage } from "../../components/language.tsx";
import { CopyButton } from "../copy-button.tsx";
import type { PanelProps } from "../ui.ts";
import { useObjectUrl } from "../use-object-url.ts";
import { FileBar, RemoveButton } from "./file-bar.tsx";
import { Dots } from "./pictures.tsx";

export function PaletteView({ session, state, running }: PanelProps<PaletteSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(({ facts }) => facts?.palette);
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.photographs, { count: open.length })}</FileBar></section>
      {open.map((source) => <Palette key={source.id} source={source} settings={state.settings} running={running} onRemove={() => session.remove([source.id])} />)}
    </>
  );
}

function Palette({ source, settings, running, onRemove }: { source: Source; settings: PaletteSettings; running: boolean; onRemove: () => void }) {
  const { t, say, number } = useLanguage();
  const url = useObjectUrl(source.file);
  const swatches = source.facts!.palette!;
  return (
    <section className="listing panel">
      <div className="table-title">
        <h2><bdi>{source.path}</bdi></h2>
        <RemoveButton name={source.path} disabled={running} onRemove={onRemove} />
      </div>
      <div className="palette">
        {url && <img src={url} alt="" />}
        <div className="shares" aria-hidden="true">{swatches.map(({ hex, share }) => <i key={hex} style={{ background: hex, flexGrow: share }} />)}</div>
        <ul>
          {swatches.map(({ hex, share }) => (
            <li key={hex}>
              <span className="swatch" style={{ background: hex }} />
              <CopyButton className="hex" text={hex} label={say(t.palette.copyColour, { colour: hex })}><bdi dir="ltr">{hex}</bdi></CopyButton>
              <small><bdi dir="ltr">{rgbText(hex)}</bdi><bdi dir="ltr">{hslText(hex)}</bdi></small>
              <span className="share">{share < 0.01 ? t.palette.less : say(t.palette.share, { share: number(Math.round(share * 100)) })}</span>
            </li>
          ))}
        </ul>
      </div>
      <div><CopyButton text={paletteText(swatches, settings.format)}>{say(t.palette.copyAll, { format: settings.format.toUpperCase() })}</CopyButton></div>
    </section>
  );
}

export function ContrastView({ session, state: { settings } }: PanelProps<ContrastSettings>) {
  const { t, say } = useLanguage();
  const { ratio, rules, fixes } = checkContrast(settings);
  const { text, background } = settings;
  return (
    <>
      <section className="contrast-sample" style={{ color: text, background }}>
        <div>
          <p className="contrast-large">{t.contrast.sampleLarge}</p>
          <p>{t.contrast.sampleText}</p>
        </div>
        <svg viewBox="0 0 120 40" width="120" height="40" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><circle cx="20" cy="20" r="14" /><rect x="48" y="6" width="28" height="28" rx="4" /><path d="M92 20l8 9 15-18" /></svg>
      </section>
      <section className="listing panel" aria-labelledby="ratio">
        <div className="ratio" role="status">
          <h2 id="ratio">{t.contrast.ratio}</h2>
          <p><bdi dir="ltr" data-testid="ratio">{contrastText(ratio)}:1</bdi></p>
        </div>
        <ul className="contrast-rules">
          {rules.map(({ id, passes, ratio: needed }) => (
            <li key={id} data-passes={passes}>
              <span className={passes ? "mark-checked" : "mark-failed"} />
              <span>{t.contrast.rules[id]}<small>{say(t.contrast.needs, { ratio: `\u2066${needed}:1\u2069` })}</small></span>
              <strong>{passes ? t.contrast.passes : t.contrast.fails}</strong>
            </li>
          ))}
        </ul>
        <div><CopyButton text={`color: ${text};\nbackground-color: ${background};\n/* ${contrastText(ratio)}:1 */\n`}>{t.contrast.copy}</CopyButton></div>
      </section>
      {fixes.length > 0 && (
        <section className="listing panel" aria-labelledby="fixes">
          <h2 id="fixes">{t.contrast.fixes}</h2>
          <p className="hint">{t.contrast.fixesHint}</p>
          <ul className="fixes">
            {fixes.map(({ target, settings: fix }) => {
              const changed = fix.text === text ? "background" : "text";
              return (
                <li key={`${target}-${changed}`}>
                  <button type="button" onClick={() => session.change(fix)}>
                    <span className="fix-sample" style={{ color: fix.text, background: fix.background }} aria-hidden="true">Aa</span>
                    <span>{say(t.contrast.fix[changed], { colour: `\u2066${fix[changed]}\u2069` })}<small>{say(t.contrast.reaches, { ratio: `\u2066${target}:1\u2069`, level: target === 7 ? "AAA" : "AA" })}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

export function FaviconView({ session, state, running, shown }: PanelProps<FaviconSettings>) {
  const { t, say } = useLanguage();
  const { source } = shown;
  const url = useObjectUrl(source?.file);
  const image = source?.facts?.image;
  const { name, background, padding } = state.settings;
  const icon = (size: number, space: number, fill?: string): CSSProperties => ({ width: size, height: size, padding: `${(size * space) / 100}px`, ...(fill && { background: fill }) });
  const picture = url && <img src={url} alt="" />;
  return (
    <>
      <section className="listing panel">
        <FileBar session={session as never} state={state} running={running} full>{source?.path ?? t.work.checking}</FileBar>
        {image && Math.max(image.width, image.height) < 512 && <p className="warning">{t.favicon.small}</p>}
        {image && image.width !== image.height && <p className="warning">{t.favicon.notSquare}</p>}
      </section>
      {image && (
        <section className="listing panel" aria-labelledby="where">
          <h2 id="where">{t.favicon.where}</h2>
          <div className="places">
            {(["light", "dark"] as const).map((theme) => (
              <figure key={theme}>
                <div className="browser-tab" data-tab={theme}><span className="icon" style={icon(16, padding)}>{picture}</span><span><bdi>{name}</bdi></span></div>
                <figcaption>{t.favicon.tab[theme]}</figcaption>
              </figure>
            ))}
            <figure>
              <div className="phone"><span className="icon" data-shape="apple" style={icon(72, padding, background)}>{picture}</span></div>
              <figcaption>{t.favicon.apple}</figcaption>
            </figure>
            <figure>
              <div className="phone"><span className="icon" data-shape="circle" style={icon(72, Math.max(maskablePadding, padding), background)}>{picture}</span></div>
              <figcaption>{t.favicon.android}</figcaption>
            </figure>
          </div>
          <h3>{t.favicon.files}</h3>
          <ul className="entries">{state.outputs.map(({ id, name, width }) => <li key={id}><bdi className="path" dir="ltr">{name}</bdi>{width && <span><bdi dir="ltr">{width} × {width}</bdi></span>}</li>)}</ul>
          <p className="hint">{say(t.favicon.use, { file: "\u2066head.html\u2069" })}</p>
        </section>
      )}
    </>
  );
}

export function SocialView(props: PanelProps<SocialSettings>) {
  const { t } = useLanguage();
  const { state, shown, running, session } = props;
  const [guides, setGuides] = useState(true);
  const url = useObjectUrl(shown.source?.file);
  const image = shown.source?.facts?.image;
  return (
    <>
      <Dots {...(props as unknown as PanelProps<unknown>)} />
      {image && url && (
        <section className="listing panel" aria-labelledby="frames-title">
          <div className="table-title">
            <h2 id="frames-title"><bdi>{shown.source!.path}</bdi></h2>
            <label className="tick"><input type="checkbox" checked={guides} onChange={(event) => setGuides(event.target.checked)} /><span>{t.social.guides}</span></label>
          </div>
          <p className="hint" id="frame-keys">{t.social.keys}</p>
          <div className="frames">
            {socialSizeIds.filter((id) => state.settings.sizes.includes(id)).map((id) => <Frame key={id} id={id} url={url} image={image} source={shown.source!} state={state} running={running} guides={guides} onChange={(frames) => session.edit({ frames })} />)}
          </div>
        </section>
      )}
    </>
  );
}

interface FrameProps {
  id: SocialSize;
  url: string;
  image: { width: number; height: number };
  source: Source;
  state: Snapshot<SocialSettings>;
  running: boolean;
  guides: boolean;
  onChange: (frames: NonNullable<Snapshot<unknown>["edits"]["frames"]>) => void;
}

function Frame({ id, url, image, source, state, running, guides, onChange }: FrameProps) {
  const { t, say } = useLanguage();
  const zoomId = useId();
  // Moves are drawn at once. The history gets one step when the person lets go.
  const [draft, setDraft] = useState<ReturnType<typeof frameOf>>();
  const [drag, setDrag] = useState<{ x: number; y: number; scale: number; from: ReturnType<typeof frameOf> }>();
  const size = socialSizes[id];
  const kept = frameOf(state.edits, source.id, id);
  const frame = draft ?? kept;
  const area = frameArea(image, id, frame);
  const safe = safeAreaOf(id);
  const name = t.social.names[id];
  const commit = (next: typeof frame) => {
    setDraft(undefined);
    const { frames = {} } = state.edits;
    onChange({ ...frames, [source.id]: { ...frames[source.id], [id]: next } });
  };
  const moved = (event: PointerEvent) => moveFrame(image, id, drag!.from, -(event.clientX - drag!.x) * drag!.scale, -(event.clientY - drag!.y) * drag!.scale);
  function press(event: KeyboardEvent) {
    const step = event.shiftKey ? 1 : Math.max(1, Math.round(area.width / 25));
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    commit(moveFrame(image, id, frame, ...move));
  }
  return (
    <figure className="frame" data-size={id}>
      <button
        type="button"
        dir="ltr"
        disabled={running}
        aria-label={say(t.social.move, { size: name })}
        aria-describedby="frame-keys"
        style={{ aspectRatio: `${size.width} / ${size.height}` }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          setDrag({ x: event.clientX, y: event.clientY, scale: area.width / event.currentTarget.getBoundingClientRect().width, from: frame });
        }}
        onPointerMove={(event) => drag && setDraft(moved(event))}
        onPointerUp={(event) => {
          if (drag) commit(moved(event));
          setDrag(undefined);
        }}
        onPointerCancel={() => {
          setDrag(undefined);
          setDraft(undefined);
        }}
        onKeyDown={press}
      >
        <img src={url} alt="" draggable={false} style={{ width: `${(image.width / area.width) * 100}%`, height: `${(image.height / area.height) * 100}%`, left: `${(-area.x / area.width) * 100}%`, top: `${(-area.y / area.height) * 100}%` }} />
        {guides && safe && <span className="safe" style={{ inset: `${safe.top * 100}% ${safe.right * 100}% ${safe.bottom * 100}% ${safe.left * 100}%` }} />}
      </button>
      <figcaption>
        <strong>{name}</strong>
        <bdi dir="ltr">{size.width} × {size.height}</bdi>
        {area.width < size.width * 0.95 && <span className="soft">{t.social.soft}</span>}
        {guides && t.social.safe[id] && <span>{t.social.safe[id]}</span>}
        <label htmlFor={zoomId}>{t.social.zoom}</label>
        <input
          id={zoomId}
          type="range"
          min={1}
          max={maxZoom}
          step={0.05}
          disabled={running}
          value={frame.zoom}
          aria-label={say(t.social.zoomFor, { size: name })}
          aria-valuetext={`${Math.round(frame.zoom * 100)}%`}
          onChange={(event) => setDraft({ ...frame, zoom: event.target.valueAsNumber })}
          onPointerUp={() => draft && commit(draft)}
          onKeyUp={() => draft && commit(draft)}
          onBlur={() => draft && commit(draft)}
        />
        {JSON.stringify(kept) !== JSON.stringify(middle) && <button type="button" className="quiet" disabled={running} aria-label={say(t.social.centreFor, { size: name })} onClick={() => commit(middle)}>{t.social.centre}</button>}
      </figcaption>
    </figure>
  );
}
