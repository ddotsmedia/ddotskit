"use client";
import type { CompareTextSettings, HashSettings } from "@ddotskit/tools/data";
import { isScaleName, scaleFormats, type ScaleSettings } from "@ddotskit/tools/design";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { ColourField, Segments, TextField, Tick } from "./fields.tsx";

export function CompareTextPanel({ session, state: { settings } }: PanelProps<CompareTextSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <Tick label={t.compareText.ignoreCase} checked={settings.ignoreCase} onChange={(ignoreCase) => session.change({ ignoreCase })} />
      <Tick label={t.compareText.ignoreSpaces} hint={t.compareText.ignoreSpacesHint} checked={settings.ignoreSpaces} onChange={(ignoreSpaces) => session.change({ ignoreSpaces })} />
    </>
  );
}

const names = { css: "CSS", tailwind: "Tailwind", json: "JSON" };
export function ScalePanel({ session, state: { settings } }: PanelProps<ScaleSettings>) {
  const { t } = useLanguage();
  function rename(name: string) {
    if (!isScaleName(name)) return false;
    session.change({ name });
    return true;
  }
  return (
    <>
      <ColourField label={t.scale.colour} value={settings.colour} onChange={(colour) => session.change({ colour })} />
      <TextField label={t.scale.name} value={settings.name} onCommit={rename} hint={t.scale.nameHint} error={t.scale.nameError} />
      <Segments title={t.scale.format} ltr options={scaleFormats.map((value) => ({ value, label: names[value] }))} value={settings.format} onChange={(format) => session.change({ format })} />
    </>
  );
}

export function HashPanel({ session, state: { settings } }: PanelProps<HashSettings>) {
  const { t } = useLanguage();
  return <Segments title={t.hash.form} ltr options={[{ value: "hex", label: "Hex" }, { value: "base64", label: "Base64" }]} value={settings.form} onChange={(form) => session.change({ form })} />;
}
