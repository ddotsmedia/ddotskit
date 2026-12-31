"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import type { ChooseColumnsSettings, JoinSettings, SplitTableSettings } from "@ddotskit/tools/tables";
import { useId, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { Choice, Segments, Tick } from "./fields.tsx";
import { namesOf, ReadingFields, type Reading } from "./table-tools.tsx";

interface Saving extends Reading {
  format: "xlsx" | "csv";
  numbers: boolean;
}

function SavingFields<Settings extends Saving>({ session, state, onlyExcel = false }: { session: Session<Settings>; state: Snapshot<Settings>; onlyExcel?: boolean }) {
  const { t } = useLanguage();
  const { format, numbers } = state.settings;
  const change = (next: Partial<Saving>) => session.change(next as Partial<Settings>);
  return (
    <>
      {!onlyExcel && <Segments title={t.unique.format} ltr options={[{ value: "xlsx", label: "Excel" }, { value: "csv", label: "CSV" }]} value={format} onChange={(format) => change({ format })} />}
      {format === "xlsx" && <Tick label={t.tables.numbers} hint={t.tables.numbersHint} checked={numbers} onChange={(numbers) => change({ numbers })} />}
      <ReadingFields session={session} state={state} />
    </>
  );
}

export function JoinPanel({ session, state }: PanelProps<JoinSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <Tick label={t.join.origin} hint={t.join.originHint} checked={state.settings.origin} onChange={(origin) => session.change({ origin })} />
      <SavingFields session={session} state={state} />
    </>
  );
}

export function SplitTablePanel({ session, state }: PanelProps<SplitTableSettings>) {
  const { t } = useLanguage();
  const { column, into } = state.settings;
  const names = [...new Set([...namesOf(state).flat(), ...(column === "" ? [] : [column])])];
  return (
    <>
      {names.length > 0 && <Choice label={t.splitTable.column} value={column || names[0]!} options={names.map((value) => ({ value, label: value }))} onChange={(column) => session.change({ column })} />}
      <Segments title={t.splitTable.into} options={[{ value: "files", label: t.splitTable.files }, { value: "sheets", label: t.splitTable.sheets }]} value={into} onChange={(into) => session.change(into === "sheets" ? { into, format: "xlsx" } : { into })} />
      <SavingFields session={session} state={state} onlyExcel={into === "sheets"} />
    </>
  );
}

export function ChooseColumnsPanel({ session, state }: PanelProps<ChooseColumnsSettings>) {
  const { t, say } = useLanguage();
  const id = useId();
  const [said, setSaid] = useState("");
  const { columns } = state.settings;
  const names = [...new Set(namesOf(state).flat())];
  // An empty list means every column, in the order of the file.
  const chosen = columns.length > 0 ? columns : names;
  const rest = names.filter((name) => !chosen.includes(name));
  function move(at: number, by: 1 | -1) {
    // Buttons at the ends stay focusable, so that the keyboard keeps its place.
    if (!chosen[at + by]) return;
    const next = [...chosen];
    [next[at], next[at + by]] = [next[at + by]!, next[at]!];
    session.change({ columns: next });
    setSaid(say(t.pdf.moved, { position: at + by + 1, total: next.length }));
  }
  return (
    <>
      <div role="group" aria-labelledby={id}>
        <h3 id={id}>{t.columns.title}</h3>
        <p className="hint">{t.columns.hint}</p>
        <ul className="ordering">
          {[...chosen, ...rest].map((name, at) => {
            const on = at < chosen.length;
            return (
              <li key={name}>
                <label className="tick">
                  <input type="checkbox" checked={on} disabled={on && chosen.length === 1} onChange={(event) => session.change({ columns: event.target.checked ? [...chosen, name] : chosen.filter((other) => other !== name) })} />
                  <span><bdi>{name}</bdi></span>
                </label>
                {on && (
                  <>
                    <button type="button" aria-disabled={at === 0} aria-label={say(t.columns.earlier, { name })} onClick={() => move(at, -1)}><Chevron up /></button>
                    <button type="button" aria-disabled={at === chosen.length - 1} aria-label={say(t.columns.later, { name })} onClick={() => move(at, 1)}><Chevron /></button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="unseen" role="status">{said}</p>
      </div>
      <SavingFields session={session} state={state} />
    </>
  );
}

const Chevron = ({ up = false }: { up?: boolean }) => <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d={up ? "M4 13l6-6 6 6" : "M4 7l6 6 6-6"} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
