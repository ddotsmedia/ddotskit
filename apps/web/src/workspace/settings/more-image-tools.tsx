"use client";
import { adjustRange, markPlaces, markSizes, plainAdjustment, type AdjustSettings, type MarkPlace, type TurnSettings, type WatermarkSettings } from "@ddotskit/tools/image";
import { useId } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { ColourField, QualityField, Segments, Slider, TextField, Tick } from "./fields.tsx";

export function TurnPanel({ session, state: { settings } }: PanelProps<TurnSettings>) {
  const { t } = useLanguage();
  const turns = { "0": t.turn.none, "90": t.turn.right, "180": t.turn.half, "270": t.turn.left };
  return (
    <>
      <Segments title={t.turn.all} options={(["0", "270", "90", "180"] as const).map((value) => ({ value, label: turns[value] }))} value={String(settings.turn) as keyof typeof turns} onChange={(turn) => session.change({ turn: Number(turn) as TurnSettings["turn"] })} />
      <Tick label={t.turn.flipX} hint={t.turn.flipXHint} checked={settings.flipX} onChange={(flipX) => session.change({ flipX })} />
      <Tick label={t.turn.flipY} checked={settings.flipY} onChange={(flipY) => session.change({ flipY })} />
      <QualityField value={settings.quality} hint={t.resize.qualityHint} onChange={(quality) => session.change({ quality })} />
    </>
  );
}

/** A small map of the page or picture. Left and right are those of the picture in every language. */
export function PlaceField<Place extends string>({ title, places, names, value, onChange }: { title: string; places: readonly Place[]; names: Record<Place, string>; value: string; onChange: (place: Place) => void }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className="place-map" dir="ltr">
        {places.map((place) => (
          <label key={place} title={names[place]}>
            <input type="radio" name={id} aria-label={names[place]} checked={value === place} onChange={() => onChange(place)} />
            <span />
          </label>
        ))}
      </div>
    </div>
  );
}

const corners = markPlaces.filter((place) => place !== "tile");

export function WatermarkPanel({ session, state: { settings } }: PanelProps<WatermarkSettings>) {
  const { t } = useLanguage();
  const tiled = settings.place === "tile";
  return (
    <>
      <TextField label={t.watermark.text} value={settings.text} error={t.watermark.textError} onCommit={(text) => session.change({ text })} />
      <Segments title={t.watermark.where} options={[{ value: "once", label: t.watermark.once }, { value: "tile", label: t.watermark.tile }]} value={tiled ? "tile" : "once"} onChange={(value) => session.change({ place: value === "tile" ? "tile" : "se" })} />
      {!tiled && <PlaceField title={t.watermark.place} places={corners} names={t.places as Record<MarkPlace, string>} value={settings.place} onChange={(place) => session.change({ place })} />}
      <Slider label={t.watermark.size} value={settings.size} {...markSizes} onChange={(size) => session.change({ size })} />
      <Slider label={t.watermark.opacity} value={settings.opacity} text={`${settings.opacity}%`} min={5} max={100} onChange={(opacity) => session.change({ opacity })} />
      <ColourField label={t.watermark.colour} value={settings.colour} onChange={(colour) => session.change({ colour })} />
      <QualityField value={settings.quality} hint={t.resize.qualityHint} onChange={(quality) => session.change({ quality })} />
    </>
  );
}

export function AdjustPanel({ session, state: { settings } }: PanelProps<AdjustSettings>) {
  const { t } = useLanguage();
  const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`).replace("-", "−");
  return (
    <>
      {(["brightness", "contrast", "saturation", "warmth"] as const).map((name) => (
        <Slider key={name} label={t.adjust[name]} value={settings[name]} text={signed(settings[name])} {...adjustRange} onChange={(value) => session.change({ [name]: value })} />
      ))}
      <div className="row">
        <button type="button" onClick={() => session.change({ ...plainAdjustment, saturation: -100, contrast: 10 })}>{t.adjust.grey}</button>
        <button type="button" onClick={() => session.change(plainAdjustment)}>{t.adjust.plain}</button>
      </div>
      <QualityField value={settings.quality} hint={t.resize.qualityHint} onChange={(quality) => session.change({ quality })} />
    </>
  );
}
