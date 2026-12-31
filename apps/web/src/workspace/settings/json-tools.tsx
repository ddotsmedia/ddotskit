"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { arrayPolicies, delimiters, drafts, type CompareJsonSettings, type FormatSettings, type JsonToCsvSettings, type ValidateSettings } from "@ddotskit/tools/data";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { Choice, Segments, TextField, Tick } from "./fields.tsx";

function Relaxed<Settings extends { relaxed: boolean }>({ session, state }: { session: Session<Settings>; state: Snapshot<Settings> }) {
  const { t } = useLanguage();
  return <Tick label={t.json.relaxed} hint={t.json.relaxedHint} checked={state.settings.relaxed} onChange={(relaxed) => session.change({ relaxed } as Partial<Settings>)} />;
}

export function FormatPanel({ session, state }: PanelProps<FormatSettings>) {
  const { t } = useLanguage();
  const { layout, sortKeys } = state.settings;
  return (
    <>
      <Choice label={t.json.layout} value={layout} options={(["2", "4", "tab", "compact"] as const).map((value) => ({ value, label: t.json.layouts[value] }))} onChange={(layout) => session.change({ layout })} />
      <Tick label={t.json.sortKeys} hint={t.json.sortKeysHint} checked={sortKeys} onChange={(sortKeys) => session.change({ sortKeys })} />
      <Relaxed session={session} state={state} />
    </>
  );
}

export function ValidatePanel({ session, state }: PanelProps<ValidateSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <Choice label={t.validate.draft} value={state.settings.draft} options={[{ value: "auto", label: t.validate.draftAuto }, ...drafts.map((value) => ({ value, label: value.length > 1 ? value : `Draft ${value}` }))]} onChange={(draft) => session.change({ draft })} />
      <Relaxed session={session} state={state} />
    </>
  );
}

export function CompareJsonPanel({ session, state }: PanelProps<CompareJsonSettings>) {
  const { t } = useLanguage();
  const { lists, key } = state.settings;
  return (
    <>
      <Segments title={t.difference.lists} options={(["position", "key"] as const).map((value) => ({ value, label: t.difference.by[value] }))} value={lists} onChange={(lists) => session.change({ lists })}>
        <p className="hint">{t.difference.byHint[lists]}</p>
      </Segments>
      {lists === "key" && <TextField label={t.difference.key} value={key} onCommit={(key) => session.change({ key })} error={t.difference.keyError} />}
      <Relaxed session={session} state={state} />
    </>
  );
}

export function JsonTablePanel({ session, state }: PanelProps<JsonToCsvSettings>) {
  const { t, say } = useLanguage();
  const { settings, sources } = state;
  const lists = new Map(sources.flatMap(({ facts }) => facts?.json?.lists ?? []).map(({ pointer, count }) => [pointer, count]));
  // A list from a saved recipe stays visible, even when no open file has it.
  if (settings.list !== null && !lists.has(settings.list)) lists.set(settings.list, 0);
  const auto = "auto";
  return (
    <>
      {lists.size > 0 && (
        <Choice
          label={t.flatten.list}
          value={settings.list === null ? auto : `=${settings.list}`}
          options={[{ value: auto, label: t.flatten.listAuto }, ...[...lists].map(([pointer, count]) => ({ value: `=${pointer}`, label: `\u2066${pointer || "/"}\u2069 (${say(t.counts.entries, { count })})` }))]}
          onChange={(value) => session.change({ list: value === auto ? null : value.slice(1) })}
        />
      )}
      <div>
        <Choice label={t.flatten.arrays} value={settings.arrays} options={arrayPolicies.map((value) => ({ value, label: t.flatten.policies[value] }))} onChange={(arrays) => session.change({ arrays })} />
        <p className="hint">{t.flatten.policyHints[settings.arrays]}</p>
      </div>
      {settings.arrays === "join" && <TextField label={t.flatten.joiner} value={settings.joiner} onCommit={(joiner) => session.change({ joiner })} error={t.flatten.joinerError} />}
      <Choice label={t.tables.delimiter} value={settings.delimiter} options={delimiters.map((value) => ({ value, label: t.tables.delimiters[value] }))} onChange={(delimiter) => session.change({ delimiter })} />
      <Tick label={t.workbook.mark} hint={t.workbook.markHint} checked={settings.byteOrderMark} onChange={(byteOrderMark) => session.change({ byteOrderMark })} />
      <Tick label={t.workbook.protect} hint={t.workbook.protectHint} checked={settings.protectFormulas} onChange={(protectFormulas) => session.change({ protectFormulas })} />
      <Relaxed session={session} state={state} />
    </>
  );
}
