"use client";
import type { SplitSettings } from "@ddotskit/tools/pdf";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { NumberField, Segments, TextField } from "./fields.tsx";

export function SplitPanel({ session, state: { settings } }: PanelProps<SplitSettings>) {
  const { t, say } = useLanguage();
  return (
    <>
      <Segments title={t.split.by} options={[{ value: "page", label: t.split.everyPage }, { value: "count", label: t.split.count }, { value: "ranges", label: t.split.ranges }]} value={settings.by} onChange={(by) => session.change({ by })} />
      {settings.by === "count" && <NumberField heading label={t.split.pagesEach} value={settings.count} error={say(t.rename.numberError, { min: 1, max: 1000 })} onCommit={(count) => count !== null && session.change({ count })} />}
      {settings.by === "ranges" && <TextField label={t.split.rangeList} value={settings.ranges} onCommit={(ranges) => session.change({ ranges })} hint={t.split.rangeHint} error={t.split.rangeError} />}
    </>
  );
}
