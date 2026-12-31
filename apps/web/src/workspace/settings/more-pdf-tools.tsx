"use client";
import { numberPlaces, type PageNumbersSettings, type PicturesToPdfSettings } from "@ddotskit/tools/pdf";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { NumberField, Segments, Slider } from "./fields.tsx";
import { PlaceField } from "./more-image-tools.tsx";

export function PaperPanel({ session, state: { settings } }: PanelProps<PicturesToPdfSettings>) {
  const { t, say } = useLanguage();
  return (
    <>
      <Segments title={t.paper.size} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "Letter" }, { value: "fit", label: t.paper.fit }]} value={settings.paper} onChange={(paper) => session.change({ paper })}>
        <p className="hint">{settings.paper === "fit" ? t.paper.fitHint : t.paper.paperHint}</p>
      </Segments>
      <Slider label={t.paper.margin} value={settings.margin} text={say(t.paper.millimetres, { count: settings.margin })} min={0} max={50} onChange={(margin) => session.change({ margin })} />
    </>
  );
}

export function NumbersPanel({ session, state: { settings } }: PanelProps<PageNumbersSettings>) {
  const { t, say } = useLanguage();
  return (
    <>
      <PlaceField title={t.numbers.place} places={numberPlaces} names={t.places} value={settings.place} onChange={(place) => session.change({ place })} />
      <Segments title={t.numbers.style} ltr options={[{ value: "plain", label: "1", name: t.numbers.styles.plain }, { value: "total", label: "1 / 10", name: t.numbers.styles.total }, { value: "dashes", label: "- 1 -", name: t.numbers.styles.dashes }]} value={settings.style} onChange={(style) => session.change({ style })} />
      <NumberField heading label={t.numbers.firstPage} hint={t.numbers.firstPageHint} value={settings.firstPage} error={say(t.rename.numberError, { min: 1, max: 1000 })} onCommit={(firstPage) => firstPage !== null && session.change({ firstPage })} />
      <NumberField heading label={t.numbers.start} value={settings.start} error={say(t.rename.numberError, { min: 0, max: 100000 })} onCommit={(start) => start !== null && session.change({ start })} />
      <Slider label={t.numbers.size} value={settings.size} min={6} max={36} onChange={(size) => session.change({ size })} />
    </>
  );
}
