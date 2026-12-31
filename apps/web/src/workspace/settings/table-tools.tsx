"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { columnsOf, delimiters, encodings, sheetOf, type CompareSettings, type CsvToExcelSettings, type Delimiter, type Encoding, type ExcelToCsvSettings, type UniqueSettings } from "@ddotskit/tools/tables";
import { useId, type ReactNode } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { Segments, Tick } from "./fields.tsx";

function Choice<Value extends string>({ label, value, options, onChange }: { label: string; value: Value; options: readonly { value: Value; label: string }[]; onChange: (value: Value) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}><h3>{label}</h3></label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value as Value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  );
}

interface Reading {
  encoding: Encoding | "auto";
  delimiter: Delimiter | "auto";
  header: boolean;
}

/** How to read text files. Hidden when only workbooks are open, because they need none of it. */
function ReadingFields<Settings extends Reading>({ session, state }: { session: Session<Settings>; state: Snapshot<Settings> }) {
  const { t } = useLanguage();
  const { settings, sources } = state;
  const hasText = sources.length === 0 || sources.some(({ facts }) => facts?.table?.encoding !== undefined);
  const change = (next: Partial<Reading>) => session.change(next as Partial<Settings>);
  const automatic = { value: "auto", label: t.tables.automatic } as const;
  return (
    <>
      {hasText && (
        <>
          <Choice label={t.tables.encoding} value={settings.encoding} options={[automatic, ...encodings.map((value) => ({ value, label: t.tables.encodings[value] }))]} onChange={(encoding) => change({ encoding })} />
          <Choice label={t.tables.delimiter} value={settings.delimiter} options={[automatic, ...delimiters.map((value) => ({ value, label: t.tables.delimiters[value] }))]} onChange={(delimiter) => change({ delimiter })} />
        </>
      )}
      <Tick label={t.tables.header} hint={t.tables.headerHint} checked={settings.header} onChange={(header) => change({ header })} />
    </>
  );
}

export function CsvPanel({ session, state }: PanelProps<CsvToExcelSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <ReadingFields session={session} state={state} />
      <Tick label={t.tables.numbers} hint={t.tables.numbersHint} checked={state.settings.numbers} onChange={(numbers) => session.change({ numbers })} />
    </>
  );
}

export function WorkbookPanel({ session, state: { settings } }: PanelProps<ExcelToCsvSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <Choice label={t.tables.delimiter} value={settings.delimiter} options={delimiters.map((value) => ({ value, label: t.tables.delimiters[value] }))} onChange={(delimiter) => session.change({ delimiter })} />
      <Tick label={t.workbook.mark} hint={t.workbook.markHint} checked={settings.byteOrderMark} onChange={(byteOrderMark) => session.change({ byteOrderMark })} />
      <Tick label={t.workbook.protect} hint={t.workbook.protectHint} checked={settings.protectFormulas} onChange={(protectFormulas) => session.change({ protectFormulas })} />
    </>
  );
}

/** Lists the columns of the open files. Chosen columns that no file has stay visible, so they can be taken out. */
function Columns({ title, hint, names, value, onChange }: { title: string; hint: ReactNode; names: readonly string[]; value: readonly string[]; onChange: (value: string[]) => void }) {
  const id = useId();
  const all = [...new Set([...names, ...value])];
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <p className="hint">{hint}</p>
      <div className="columns">
        {all.map((name) => (
          <label key={name} className="tick">
            <input type="checkbox" checked={value.includes(name)} onChange={(event) => onChange(event.target.checked ? all.filter((other) => other === name || value.includes(other)) : value.filter((other) => other !== name))} />
            <span><bdi>{name}</bdi></span>
          </label>
        ))}
      </div>
    </div>
  );
}

const namesOf = ({ sources, edits, settings }: Snapshot<{ header: boolean }>) =>
  sources.flatMap(({ id, facts }) => (facts?.table ? [columnsOf(sheetOf({ id, table: facts.table }, edits), settings.header)] : []));

function MatchingFields<Settings extends Reading & { ignoreCase: boolean; ignoreSpaces: boolean }>({ session, state: { settings } }: { session: Session<Settings>; state: Snapshot<Settings> }) {
  const { t } = useLanguage();
  const change = (next: { ignoreCase?: boolean; ignoreSpaces?: boolean }) => session.change(next as Partial<Settings>);
  return (
    <>
      <Tick label={t.tables.ignoreCase} checked={settings.ignoreCase} onChange={(ignoreCase) => change({ ignoreCase })} />
      <Tick label={t.tables.ignoreSpaces} checked={settings.ignoreSpaces} onChange={(ignoreSpaces) => change({ ignoreSpaces })} />
    </>
  );
}

export function UniquePanel({ session, state }: PanelProps<UniqueSettings>) {
  const { t } = useLanguage();
  const { settings } = state;
  return (
    <>
      <Columns title={t.unique.columns} hint={settings.columns.length === 0 ? t.unique.columnsAll : t.unique.columnsSome} names={[...new Set(namesOf(state).flat())]} value={settings.columns} onChange={(columns) => session.change({ columns })} />
      <Segments title={t.unique.which} options={[{ value: "first", label: t.unique.first }, { value: "last", label: t.unique.last }]} value={settings.keep} onChange={(keep) => session.change({ keep })} />
      <MatchingFields session={session} state={state} />
      <Segments title={t.unique.format} ltr options={[{ value: "xlsx", label: "Excel" }, { value: "csv", label: "CSV" }]} value={settings.format} onChange={(format) => session.change({ format })}>
        <p className="hint">{settings.format === "xlsx" ? t.unique.excelHint : t.unique.csvHint}</p>
      </Segments>
      <ReadingFields session={session} state={state} />
    </>
  );
}

export function ComparePanel({ session, state }: PanelProps<CompareSettings>) {
  const { t } = useLanguage();
  const { settings } = state;
  const [first = [], second] = namesOf(state);
  const shared = second ? first.filter((name) => second.includes(name)) : first;
  return (
    <>
      <Columns title={t.compare.keys} hint={t.compare.keysHint} names={shared} value={settings.keys.length > 0 ? settings.keys : shared.slice(0, 1)} onChange={(keys) => keys.length > 0 && session.change({ keys })} />
      <MatchingFields session={session} state={state} />
      <ReadingFields session={session} state={state} />
    </>
  );
}
