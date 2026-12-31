"use client";
import { cropArea, cropRatios, imageTypes, largestArea, limitRange, resizedTo, sizeRange, toShares, type CompressSettings, type ConvertSettings, type CropSettings, type ResizeSettings } from "@ddotskit/tools/image";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { FormatField, NumberField, QualityField, Segments, Tick } from "./fields.tsx";

export function ResizePanel({ session, state: { settings }, shown }: PanelProps<ResizeSettings>) {
  const { t, say } = useLanguage();
  const error = say(t.resize.sizeError, sizeRange);
  function setRatio(keepRatio: boolean) {
    if (keepRatio) return session.change({ keepRatio });
    // Without the lock both sides are needed, so they start from what the lock gives now.
    const image = shown.source?.facts?.image;
    const size = image ? resizedTo(image, settings) : { width: settings.width ?? settings.height!, height: settings.height ?? settings.width! };
    return session.change({ keepRatio, ...size });
  }
  return (
    <>
      <Segments title={t.resize.by} options={[{ value: "pixels", label: t.resize.pixels }, { value: "percent", label: t.resize.percent }]} value={settings.by} onChange={(by) => session.change({ by })} />
      {settings.by === "pixels" ? (
        <>
          <div className="pair">
            <NumberField label={t.resize.width} value={settings.width} placeholder={t.resize.automatic} error={error} onCommit={(width) => session.change({ width })} />
            <NumberField label={t.resize.height} value={settings.height} placeholder={t.resize.automatic} error={error} onCommit={(height) => session.change({ height })} />
          </div>
          <Tick label={t.resize.keepRatio} hint={t.resize.keepRatioHint} checked={settings.keepRatio} onChange={setRatio} />
        </>
      ) : (
        <NumberField heading label={t.resize.percentage} value={settings.percent} error={t.resize.percentError} onCommit={(percent) => percent !== null && session.change({ percent })} />
      )}
      <Tick label={t.recipe.enlarge} hint={t.recipe.enlargeHint} checked={settings.enlarge} onChange={(enlarge) => session.change({ enlarge })} />
      <QualityField value={settings.quality} hint={t.resize.qualityHint} onChange={(quality) => session.change({ quality })} />
    </>
  );
}

export function CropPanel({ session, state: { settings, sources }, shown }: PanelProps<CropSettings>) {
  const { t } = useLanguage();
  const image = shown.source?.facts?.image;
  const area = image && cropArea(image, settings);
  const setSide = (side: "x" | "y" | "width" | "height") => (value: number | null) => {
    if (!image || !area || value === null) return false;
    const [own, start] = side === "x" || side === "width" ? [image.width, area.x] : [image.height, area.y];
    const isSize = side === "width" || side === "height";
    if (isSize ? value < 1 || value > own : value >= own) return false;
    const next = { ...area, [side]: value };
    // Keeps the whole area inside the picture by moving it back.
    if (isSize && start + value > own) next[side === "width" ? "x" : "y"] = own - value;
    const ratio = settings.ratio;
    if (isSize && ratio !== "free") {
      const [wide, high] = ratio.split(":").map(Number);
      if (side === "width") next.height = Math.round((value * high!) / wide!);
      else next.width = Math.round((value * wide!) / high!);
      if (next.width > image.width || next.height > image.height) return false;
      next.x = Math.min(next.x, image.width - next.width);
      next.y = Math.min(next.y, image.height - next.height);
    }
    return session.change(toShares(image, next));
  };
  const fields = [["x", t.crop.left], ["y", t.crop.top], ["width", t.crop.width], ["height", t.crop.height]] as const;
  return (
    <>
      <Segments
        title={t.crop.ratio}
        options={cropRatios.map((ratio) => ({ value: ratio, label: ratio === "free" ? t.crop.free : <bdi dir="ltr">{ratio}</bdi> }))}
        value={settings.ratio}
        onChange={(ratio) => session.change({ ratio, ...(ratio !== "free" && image && largestArea(image, ratio)) })}
      />
      {area && (
        <div role="group" aria-labelledby="crop-area">
          <h3 id="crop-area">{t.crop.area}</h3>
          <div className="pair">
            {fields.map(([side, label]) => <NumberField key={side} label={label} value={area[side]} error={t.crop.areaError} onCommit={setSide(side)} />)}
          </div>
          {sources.length > 1 && <p className="hint">{t.crop.many}</p>}
        </div>
      )}
      <QualityField value={settings.quality} hint={t.resize.qualityHint} onChange={(quality) => session.change({ quality })} />
    </>
  );
}

export function ConvertPanel({ session, state: { settings, sources } }: PanelProps<ConvertSettings>) {
  const { t, say } = useLanguage();
  const transparent = sources.filter(({ facts }) => facts?.image?.mayBeTransparent).length;
  return (
    <>
      <FormatField types={imageTypes} value={settings.format} onChange={(format) => session.change({ format })} />
      {settings.format !== "image/png" && <QualityField value={settings.quality} onChange={(quality) => session.change({ quality })} />}
      {settings.format === "image/jpeg" && (
        <div>
          <label className="colour">
            <input type="color" value={settings.background} aria-describedby={transparent > 0 ? "transparency" : undefined} onChange={(event) => session.change({ background: event.target.value })} />
            {t.convert.background}
          </label>
          {transparent > 0 && <p id="transparency" className="warning" role="status">{say(t.convert.transparent, { count: transparent })}</p>}
        </div>
      )}
    </>
  );
}

export function CompressPanel({ session, state: { settings, sources } }: PanelProps<CompressSettings>) {
  const { t, say } = useLanguage();
  const transparent = settings.format === "image/jpeg" && sources.some(({ facts }) => facts?.image?.mayBeTransparent);
  return (
    <>
      <NumberField heading label={t.compress.limit} hint={t.compress.limitHint} value={settings.kilobytes} error={say(t.compress.limitError, limitRange)} onCommit={(kilobytes) => kilobytes !== null && session.change({ kilobytes })} />
      <FormatField types={["image/webp", "image/jpeg"]} value={settings.format} onChange={(format) => session.change({ format })}>
        {transparent && <p className="warning">{t.recipe.transparent}</p>}
      </FormatField>
      <Tick label={t.compress.mayShrink} hint={t.compress.mayShrinkHint} checked={settings.mayShrink} onChange={(mayShrink) => session.change({ mayShrink })} />
    </>
  );
}
