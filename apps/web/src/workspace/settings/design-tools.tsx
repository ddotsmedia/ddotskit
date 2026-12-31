"use client";
import { paletteFormats, paletteRange, socialSizeIds, socialSizes, type ContrastSettings, type FaviconSettings, type PaletteSettings, type SocialSettings } from "@ddotskit/tools/design";
import { imageTypes } from "@ddotskit/tools/image";
import { useId } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { ColourField, FormatField, QualityField, Segments, TextField } from "./fields.tsx";

function Slider({ label, value, text = String(value), min, max, onChange }: { label: string; value: number; text?: string; min: number; max: number; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div>
      <label className="with-value" htmlFor={id}><h3>{label}</h3><output htmlFor={id}>{text}</output></label>
      <input id={id} type="range" min={min} max={max} value={value} aria-valuetext={text} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </div>
  );
}

export function PalettePanel({ session, state: { settings } }: PanelProps<PaletteSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <Slider label={t.palette.count} value={settings.count} {...paletteRange} onChange={(count) => session.change({ count })} />
      <Segments title={t.palette.format} options={paletteFormats.map((value) => ({ value, label: value.toUpperCase() }))} value={settings.format} ltr onChange={(format) => session.change({ format })} />
    </>
  );
}

export function ContrastPanel({ session, state: { settings } }: PanelProps<ContrastSettings>) {
  const { t } = useLanguage();
  const { text, background } = settings;
  return (
    <>
      <ColourField label={t.contrast.text} value={text} onChange={(text) => session.change({ text })} />
      <ColourField label={t.contrast.background} value={background} onChange={(background) => session.change({ background })} />
      <button type="button" onClick={() => session.change({ text: background, background: text })}>{t.contrast.swap}</button>
      <p className="hint">{t.contrast.formats}</p>
    </>
  );
}

export function FaviconPanel({ session, state: { settings } }: PanelProps<FaviconSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <TextField label={t.favicon.name} value={settings.name} hint={t.favicon.nameHint} error={t.favicon.nameError} onCommit={(name) => session.change({ name })} />
      <Slider label={t.favicon.padding} value={settings.padding} text={`${settings.padding}%`} min={0} max={30} onChange={(padding) => session.change({ padding })} />
      <div>
        <ColourField label={t.favicon.background} value={settings.background} onChange={(background) => session.change({ background })} />
        <p className="hint">{t.favicon.backgroundHint}</p>
      </div>
      <div>
        <ColourField label={t.favicon.theme} value={settings.theme} onChange={(theme) => session.change({ theme })} />
        <p className="hint">{t.favicon.themeHint}</p>
      </div>
    </>
  );
}

export function SocialPanel({ session, state: { settings } }: PanelProps<SocialSettings>) {
  const { t } = useLanguage();
  const id = useId();
  const { sizes } = settings;
  return (
    <>
      <div role="group" aria-labelledby={id}>
        <h3 id={id}>{t.social.sizes}</h3>
        <div className="columns all">
          {socialSizeIds.map((size) => {
            const last = sizes.length === 1 && sizes[0] === size;
            return (
              <label key={size} className="tick">
                <input type="checkbox" checked={sizes.includes(size)} disabled={last} onChange={(event) => session.change({ sizes: socialSizeIds.filter((own) => (own === size ? event.target.checked : sizes.includes(own))) })} />
                <span>{t.social.names[size]}<small><bdi dir="ltr">{socialSizes[size].width} × {socialSizes[size].height}</bdi></small></span>
              </label>
            );
          })}
        </div>
      </div>
      <FormatField types={imageTypes} value={settings.format} onChange={(format) => session.change({ format })} />
      {settings.format !== "image/png" && <QualityField value={settings.quality} onChange={(quality) => session.change({ quality })} />}
    </>
  );
}
