"use client";
import type { ReadySource, Source } from "@ddotskit/tools/runtime";
import { cellText, columnsOf, comparedFiles, plainNumber, sheetOf, type Cell, type CompareSettings, type CsvToExcelSettings, type ExcelToCsvSettings, type SheetFacts, type UniqueSettings } from "@ddotskit/tools/tables";
import { useId, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { OutcomeProps, PanelProps } from "../ui.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";

/** Files keep their last facts while they are read again, so the screen stays in place. */
export const isOpen = (source: Source): source is Source & { facts: { table: NonNullable<ReadySource["table"]> } } => source.facts?.table !== undefined && (source.state === "ready" || source.state === "checking");
export const asReady = ({ id, facts }: Source) => ({ id, ...(facts?.table && { table: facts.table }) });
const shownRows = 12;

export function Preview({ sheet, header, numbers = false, label }: { sheet: SheetFacts; header: boolean; numbers?: boolean; label: string }) {
  const { t, say } = useLanguage();
  if (sheet.rows === 0) return <p className="hint">{t.tables.empty}</p>;
  const rows = sheet.preview.slice(header ? 1 : 0, shownRows + (header ? 1 : 0));
  const width = Math.min(sheet.width, sheet.preview.reduce((most, row) => Math.max(most, row.length), 0));
  const names = columnsOf(sheet, header).slice(0, width);
  const hidden = sheet.rows - rows.length - (header ? 1 : 0);
  return (
    <>
      <div className="sheet" tabIndex={0} role="region" aria-label={label}>
        <table>
          <thead><tr>{names.map((name) => <th key={name} scope="col"><bdi>{name}</bdi></th>)}</tr></thead>
          <tbody>
            {rows.map((row, at) => <tr key={at}>{names.map((name, column) => <CellView key={name} cell={row[column] ?? null} numbers={numbers} />)}</tr>)}
          </tbody>
        </table>
      </div>
      {(hidden > 0 || sheet.width > width) && <p className="hint">{[hidden > 0 && say(t.tables.moreRows, { count: hidden }), sheet.width > width && say(t.tables.moreColumns, { count: sheet.width - width })].filter(Boolean).join(" ")}</p>}
    </>
  );
}

function CellView({ cell, numbers }: { cell: Cell; numbers: boolean }) {
  const isNumber = typeof cell === "number" || (numbers && plainNumber(cell) !== undefined);
  return <td data-number={isNumber || undefined}><bdi>{cellText(cell)}</bdi></td>;
}

export function SheetPicker({ session, state, source, running }: Pick<PanelProps<never>, "session" | "state" | "running"> & { source: Source }) {
  const { t } = useLanguage();
  const id = useId();
  const sheets = source.facts!.table!.sheets;
  if (sheets.length < 2) return null;
  return (
    <div className="sheet-picker">
      <label htmlFor={id}>{t.tables.sheet}</label>
      <select id={id} disabled={running} value={sheetOf(asReady(source), state.edits).name} onChange={(event) => session.edit({ sheets: { ...state.edits.sheets, [source.id]: event.target.value }, keptRows: { ...state.edits.keptRows, [source.id]: [] } })}>
        {sheets.map(({ name }) => <option key={name}>{name}</option>)}
      </select>
    </div>
  );
}

export function FileTitle({ session, source, running, children }: { session: PanelProps<never>["session"]; source: Source; running: boolean; children: React.ReactNode }) {
  return (
    <div className="table-title">
      <div>
        <h2><bdi>{source.path}</bdi></h2>
        <p className="hint">{children}</p>
      </div>
      <RemoveButton name={source.path} disabled={running} onRemove={() => session.remove([source.id])} />
    </div>
  );
}

export function useSizes() {
  const { t, say } = useLanguage();
  return (sheet: SheetFacts, header: boolean) => say(t.tables.size, { rows: say(t.counts.rows, { count: Math.max(0, sheet.rows - (header ? 1 : 0)) }), columns: say(t.counts.columns, { count: sheet.width }) });
}

export function CsvView({ session, state, running }: PanelProps<CsvToExcelSettings>) {
  const { t, say } = useLanguage();
  const size = useSizes();
  const open = state.sources.filter(isOpen);
  const { header, numbers } = state.settings;
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => {
        const { sheets, encoding, delimiter } = source.facts.table;
        return (
          <section key={source.id} className="listing panel">
            <FileTitle session={session as never} source={source} running={running}>
              {size(sheets[0]!, header)}. {encoding && delimiter && say(t.tables.readAs, { encoding: t.tables.encodings[encoding], delimiter: t.tables.delimiters[delimiter] })}
            </FileTitle>
            <Preview sheet={sheets[0]!} header={header} numbers={numbers} label={say(t.tables.preview, { file: source.path })} />
          </section>
        );
      })}
    </>
  );
}

export function WorkbookView({ session, state, running }: PanelProps<ExcelToCsvSettings>) {
  const { t, say } = useLanguage();
  const size = useSizes();
  const open = state.sources.filter(isOpen);
  const [shown, setShown] = useState<Record<string, string>>({});
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.workbook.chosen, { done: state.outputs.length, total: state.plan.outputs.length })}</FileBar></section>
      {open.map((source) => {
        const { sheets } = source.facts.table;
        const outputs = state.plan.outputs.filter(({ sourceId }) => sourceId === source.id);
        const sheetName = ({ task }: (typeof outputs)[number]) => (task?.kind === "table" ? task.read.sheet : undefined);
        const sheet = sheets.find(({ name }) => name === shown[source.id]) ?? sheets.find(({ rows }) => rows > 0) ?? sheets[0]!;
        return (
          <section key={source.id} className="listing panel">
            <FileTitle session={session as never} source={source} running={running}>{say(t.counts.sheets, { count: sheets.length })}</FileTitle>
            <ul className="entries" aria-label={t.workbook.sheets}>
              {sheets.map((own) => {
                const output = outputs.find((output) => sheetName(output) === own.name);
                return (
                  <li key={own.name}>
                    <label>
                      <input type="checkbox" disabled={running || !output} checked={output !== undefined && !state.deselected.has(output.id)} onChange={(event) => session.select([output!.id], event.target.checked)} />
                      <bdi className="path">{own.name}</bdi>
                    </label>
                    <span>{own.rows > 0 ? size(own, false) : t.tables.empty}</span>
                    <button type="button" className="quiet" aria-pressed={own === sheet} aria-label={say(t.work.show, { file: own.name })} onClick={() => setShown({ ...shown, [source.id]: own.name })}>{t.workbook.show}</button>
                  </li>
                );
              })}
            </ul>
            <Preview sheet={sheet} header={false} label={say(t.tables.preview, { file: sheet.name })} />
          </section>
        );
      })}
    </>
  );
}

export function UniqueView({ session, state, running }: PanelProps<UniqueSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => <UniqueFile key={source.id} source={source} session={session} state={state} running={running} />)}
    </>
  );
}

function UniqueFile({ session, state, running, source }: Omit<PanelProps<UniqueSettings>, "shown"> & { source: Source }) {
  const { t, say, number } = useLanguage();
  const size = useSizes();
  const { header } = state.settings;
  const sheet = sheetOf(asReady(source), state.edits);
  const { count = 0, groups = [] } = source.facts!.table!.repeated ?? {};
  const { items, more } = useShownItems(groups, 20);
  const kept = new Set(state.edits.keptRows?.[source.id]);
  const listed = groups.reduce((sum, group) => sum + group.length - 1, 0);
  const names = columnsOf(sheet, header).slice(0, sheet.preview.reduce((most, row) => Math.max(most, row.length), 0));
  const keep = (row: number, on: boolean) => session.edit({ keptRows: { ...state.edits.keptRows, [source.id]: on ? [...kept, row].sort((a, b) => a - b) : [...kept].filter((other) => other !== row) } });
  return (
    <section className="listing panel">
      <FileTitle session={session as never} source={source} running={running}>{size(sheet, header)}</FileTitle>
      <SheetPicker session={session as never} state={state as never} source={source} running={running} />
      <p className="count" role="status">{count > 0 ? say(t.unique.found, { count: count - kept.size }) : t.unique.none}</p>
      {count > 0 ? (
        <>
          <div className="sheet" tabIndex={0} role="region" aria-label={t.unique.review}>
            <table className="repeats">
              <thead><tr><th scope="col">{t.unique.what}</th><th scope="col">{t.tables.row}</th>{names.map((name) => <th key={name} scope="col"><bdi>{name}</bdi></th>)}</tr></thead>
              {items.map((group) => (
                <tbody key={group[0]!.row}>
                  {group.map(({ row, cells }, at) => {
                    const stays = at === 0 || kept.has(row);
                    return (
                      <tr key={row} data-out={!stays || undefined}>
                        <td>
                          {at === 0 ? <strong>{t.unique.stays}</strong> : (
                            <label><input type="checkbox" checked={stays} disabled={running} aria-label={say(t.unique.keepRow, { row: row + 1 })} onChange={(event) => keep(row, event.target.checked)} />{t.unique.keep}</label>
                          )}
                        </td>
                        <td data-number>{number(row + 1)}</td>
                        {names.map((name, column) => <CellView key={name} cell={cells[column] ?? null} numbers={false} />)}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </div>
          {more}
          {listed < count && <p className="hint">{say(t.unique.limited, { count: groups.length })}</p>}
        </>
      ) : (
        <Preview sheet={sheet} header={header} label={say(t.tables.preview, { file: source.path })} />
      )}
    </section>
  );
}

export function CompareView({ session, state, running }: PanelProps<CompareSettings>) {
  const { t, say } = useLanguage();
  const size = useSizes();
  const open = comparedFiles(state.sources.filter(isOpen), state.edits);
  const { header } = state.settings;
  return (
    <>
      <section className="listing panel">
        <FileBar session={session as never} state={state} running={running} full={state.sources.length >= 2}>{open.length < 2 ? t.compare.needsTwo : t.compare.both}</FileBar>
        {open.length === 2 && <div><button type="button" disabled={running} onClick={() => session.edit({ swapped: !state.edits.swapped })}>{t.compare.swap}</button></div>}
      </section>
      <div className="versus">
        {open.map((source, at) => {
          const sheet = sheetOf(asReady(source), state.edits);
          return (
            <section key={source.id} className="listing panel">
              <p className="versus-side">{at === 0 ? t.compare.first : t.compare.second}</p>
              <FileTitle session={session as never} source={source} running={running}>{size(sheet, header)}</FileTitle>
              <SheetPicker session={session as never} state={state as never} source={source} running={running} />
              <Preview sheet={sheet} header={header} label={say(t.tables.preview, { file: source.path })} />
            </section>
          );
        })}
      </div>
    </>
  );
}

const outcomes = ["changed", "onlyFirst", "onlySecond", "ambiguous", "unchanged"] as const;

/** The answer itself, so nobody has to open the workbook to see it. */
export function CompareOutcome({ state }: OutcomeProps) {
  const { t, say, number } = useLanguage();
  const facts = [...state.results.values()].find(({ comparison }) => comparison)?.comparison;
  const { items, more } = useShownItems(facts?.changes ?? [], 20);
  if (!facts) return null;
  return (
    <section className="listing panel" aria-labelledby="compare-title">
      <h2 id="compare-title">{t.compare.summary}</h2>
      <dl className="tally">{outcomes.map((key) => <div key={key} data-outcome={key}><dt>{t.compare.outcomes[key]}</dt><dd>{number(facts[key])}</dd></div>)}</dl>
      {items.length > 0 && (
        <div className="sheet" tabIndex={0} role="region" aria-label={t.compare.outcomes.changed}>
          <table>
            <thead><tr><th scope="col">{t.compare.key}</th><th scope="col">{t.compare.column}</th><th scope="col">{t.compare.first}</th><th scope="col">{t.compare.second}</th><th scope="col">{t.compare.difference}</th></tr></thead>
            <tbody>
              {items.map(({ key, column, from, to, difference }, at) => (
                <tr key={at}><td><bdi>{key}</bdi></td><td><bdi>{column}</bdi></td><td><bdi>{from}</bdi></td><td><bdi>{to}</bdi></td><td data-number><bdi dir="ltr">{difference === undefined ? "" : `${difference > 0 ? "+" : ""}${difference}`}</bdi></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {more}
      {facts.ambiguous > 0 && (
        <div className="warning">
          <p>{say(t.compare.ambiguousHint, { count: facts.ambiguous })}</p>
          <ul>{facts.ambiguousKeys.slice(0, 10).map(({ key, first, second }) => <li key={key}>{say(t.compare.ambiguousKey, { key: `\u2068${key}\u2069`, first, second })}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
