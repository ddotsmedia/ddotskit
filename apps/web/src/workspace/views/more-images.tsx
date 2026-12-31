"use client";
import { drawMark, turningOf, type TurnSettings, type WatermarkSettings } from "@ddotskit/tools/image";
import type { Source } from "@ddotskit/tools/runtime";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { useObjectUrl } from "../use-object-url.ts";
import { useShownItems } from "./file-bar.tsx";
import { Dots } from "./pictures.tsx";

const isReady = ({ state }: Source) => state === "ready";

export function TurnView(props: PanelProps<TurnSettings>) {
  const { session, state, running } = props;
  const { t, say } = useLanguage();
  const [said, setSaid] = useState("");
  const { items, more } = useShownItems(state.sources.filter(isReady), 24);
  function turn(source: Source) {
    const next = ((state.edits.turns?.[source.id] ?? 0) + 90) % 360;
    session.edit({ turns: { ...state.edits.turns, [source.id]: next } });
    setSaid(say(t.turn.said, { file: source.path, degrees: turningOf(state.settings, { turns: { [source.id]: next } }, source.id).turn }));
  }
  return (
    <>
      <Dots {...(props as unknown as PanelProps<unknown>)} />
      {items.length > 0 && (
        <section className="listing panel">
          <p className="hint">{t.turn.hint}</p>
          <ul className="turning">
            {items.map((source) => <TurnCard key={source.id} source={source} turning={turningOf(state.settings, state.edits, source.id)} disabled={running} onTurn={() => turn(source)} />)}
          </ul>
          {more}
          <p className="unseen" role="status">{said}</p>
        </section>
      )}
    </>
  );
}

function TurnCard({ source, turning: { turn, flipX, flipY }, disabled, onTurn }: { source: Source; turning: ReturnType<typeof turningOf>; disabled: boolean; onTurn: () => void }) {
  const { t } = useLanguage();
  const url = useObjectUrl(source.file);
  const unchanged = turn === 0 && !flipX && !flipY;
  return (
    <li data-unchanged={unchanged || undefined}>
      <button type="button" disabled={disabled} onClick={onTurn}>
        <span className="turn-frame">{url && <img src={url} alt="" loading="lazy" decoding="async" style={{ transform: `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1}) rotate(${turn}deg)` }} />}</span>
        <span className="turn-name"><bdi>{source.path}</bdi></span>
        <small>{unchanged ? t.turn.stays : <bdi dir="ltr">{turn}°{flipX && " ↔"}{flipY && " ↕"}</bdi>}</small>
        <span className="unseen">{t.turn.one}</span>
      </button>
    </li>
  );
}

const previewSide = 1400;

export function WatermarkView(props: PanelProps<WatermarkSettings>) {
  const { state, shown: { source } } = props;
  const { t, say } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const url = useObjectUrl(source?.file);
  const [picture, setPicture] = useState<HTMLImageElement>();
  useEffect(() => {
    if (!url) return;
    let wanted = true;
    const image = new Image();
    image.src = url;
    image.decode().then(() => wanted && setPicture(image), () => undefined);
    return () => void (wanted = false);
  }, [url]);
  const { settings } = state;
  const image = source?.facts?.image;
  useEffect(() => {
    if (!picture || !image || !canvas.current || picture.src !== url) return;
    const scale = Math.min(1, previewSide / Math.max(image.width, image.height));
    const [width, height] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))];
    canvas.current.width = width;
    canvas.current.height = height;
    const drawing = canvas.current.getContext("2d")!;
    drawing.drawImage(picture, 0, 0, width, height);
    // The same code draws the finished picture, so this shows exactly what the person gets.
    drawMark(drawing, width, height, settings);
  }, [picture, image, settings, url]);
  return (
    <>
      <Dots {...(props as unknown as PanelProps<unknown>)} />
      {source && image && (
        <figure className="marked">
          <canvas ref={canvas} role="img" aria-label={say(t.watermark.preview, { file: source.path, text: settings.text })} />
          <figcaption className="hint"><bdi>{source.path}</bdi> <bdi dir="ltr">{image.width} × {image.height}</bdi></figcaption>
        </figure>
      )}
    </>
  );
}
