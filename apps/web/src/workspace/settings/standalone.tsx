"use client";
import { textCodes, type EncodeSettings } from "@ddotskit/tools/data";
import { qrLevels, type QrSettings } from "@ddotskit/tools/design";
import { checksumKinds, splitRange, type ChecksumSettings, type SplitFileSettings } from "@ddotskit/tools/files";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { Choice, ColourField, NumberField, Segments, Slider } from "./fields.tsx";

export function EncodePanel({ session, state: { settings } }: PanelProps<EncodeSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <Segments title={t.encode.direction} options={[{ value: "encode", label: t.encode.encode }, { value: "decode", label: t.encode.decode }]} value={settings.direction} onChange={(direction) => session.change({ direction })} />
      <Choice label={t.encode.code} value={settings.code} options={textCodes.map((value) => ({ value, label: t.encode.codes[value] }))} onChange={(code) => session.change({ code })} />
      <p className="hint">{t.encode.about[settings.code]}</p>
    </>
  );
}

export function QrPanel({ session, state: { settings } }: PanelProps<QrSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <ColourField label={t.qr.colour} value={settings.colour} onChange={(colour) => session.change({ colour })} />
      <ColourField label={t.qr.background} value={settings.background} onChange={(background) => session.change({ background })} />
      <Slider label={t.qr.margin} value={settings.margin} min={0} max={10} onChange={(margin) => session.change({ margin })} />
      <div>
        <Choice label={t.qr.level} value={settings.level} options={qrLevels.map((value) => ({ value, label: t.qr.levels[value] }))} onChange={(level) => session.change({ level })} />
        <p className="hint">{t.qr.levelHint}</p>
      </div>
    </>
  );
}

export function ChecksumPanel({ session, state: { settings } }: PanelProps<ChecksumSettings>) {
  const { t } = useLanguage();
  return (
    <div>
      <Choice label={t.checksums.algorithm} value={settings.algorithm} options={checksumKinds.map((value) => ({ value, label: value }))} onChange={(algorithm) => session.change({ algorithm })} />
      <p className="hint">{settings.algorithm === "SHA-1" ? t.checksums.weak : t.checksums.algorithmHint}</p>
    </div>
  );
}

export function SplitFilePanel({ session, state: { settings } }: PanelProps<SplitFileSettings>) {
  const { t, say } = useLanguage();
  return (
    <>
      <NumberField heading label={t.parts.size} hint={t.parts.sizeHint} value={settings.size} error={say(t.parts.sizeError, splitRange)} onCommit={(size) => size !== null && session.change({ size })} />
      <Segments title={t.parts.unit} ltr options={[{ value: "KB", label: "KB" }, { value: "MB", label: "MB" }]} value={settings.unit} onChange={(unit) => session.change({ unit })} />
    </>
  );
}
