"use client";
import type { Source } from "@ddotskit/tools/runtime";
import { cellText, cleanRuleOf, cleanTable, columnsOf, joinedColumns, pickColumns, sheetOf, type ChooseColumnsSettings, type CleanSettings, type JoinSettings, type SheetFacts, type SplitTableSettings, type SummarySettings } from "@ddotskit/tools/tables";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { FileBar, useShownItems } from "./file-bar.tsx";
import { asReady, FileTitle, isOpen, Preview, SheetPicker, useSizes } from "./tables.tsx";

type FileProps<Settings> = Pick<PanelProps<Settings>, "session" | "state" | "running"> & { source: Source; children: React.ReactNode };

function TableFile<Settings extends { header: boolean }>({ session, state, running, source, children }: FileProps<Settings>) {
  const size = useSizes();
  return (
    <section className="listing panel">
      <FileTitle session={session as never} source={source} running={running}>{size(sheetOf(asReady(source), state.edits), state.settings.header)}</FileTitle>
      <SheetPicker session={session as never} state={state as never} source={source} running={running} />
      {children}
    </section>
  );
}

export function JoinView({ session, state, running }: PanelProps<JoinSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  const { header } = state.settings;
  const sheets = open.map((source) => sheetOf(asReady(source), state.edits)).filter(({ rows }) => rows > 0);
  const columns = joinedColumns(sheets, header);
  const own = sheets.map((sheet) => new Set(columnsOf(sheet, header)));
  return (
    <>
      <section className="listing panel">
        <FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar>
        {open.length === 1 && <p className="hint">{t.join.needsTwo}</p>}
        {columns.length > 0 && (
          <div>
            <h2>{say(t.join.columns, { columns: say(t.counts.columns, { count: columns.length }) })}</h2>
            <ul className="name-chips">
              {columns.map((name) => {
                const partial = own.some((names) => !names.has(name));
                return <li key={name} data-partial={partial || undefined}><bdi>{name}</bdi>{partial && <small>{say(t.join.some, { done: own.filter((names) => names.has(name)).length, total: own.length })}</small>}</li>;
              })}
            </ul>
          </div>
        )}
      </section>
      {open.map((source) => (
        <TableFile key={source.id} session={session} state={state} running={running} source={source}>
          <Preview sheet={sheetOf(asReady(source), state.edits)} header={header} label={say(t.tables.preview, { file: source.path })} />
        </TableFile>
      ))}
    </>
  );
}

export function SplitTableView({ session, state, running }: PanelProps<SplitTableSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => (
        <TableFile key={source.id} session={session} state={state} running={running} source={source}>
          <Values session={session} state={state} running={running} source={source} />
          <Preview sheet={sheetOf(asReady(source), state.edits)} header={state.settings.header} label={say(t.tables.preview, { file: source.path })} />
        </TableFile>
      ))}
    </>
  );
}

function Values({ session, state, running, source }: Omit<FileProps<SplitTableSettings>, "children">) {
  const { t, say } = useLanguage();
  const values = source.facts!.table!.groups?.values ?? [];
  const { items, more } = useShownItems(values, 20);
  const outputs = state.plan.outputs.filter(({ sourceId }) => sourceId === source.id);
  if (outputs.length === 0) return null;
  return (
    <div>
      <h3>{say(t.splitTable.values, { count: values.length })}</h3>
      <ul className="entries">
        {items.map(({ value, rows }) => {
          const output = outputs.find(({ task }) => task?.kind === "table" && task.make === "part" && task.value === value);
          const name = <bdi className="path">{value || t.splitTable.empty}</bdi>;
          return (
            <li key={value}>
              {output ? <label><input type="checkbox" disabled={running} checked={!state.deselected.has(output.id)} onChange={(event) => session.select([output.id], event.target.checked)} />{name}</label> : name}
              <span>{say(t.counts.rows, { count: rows })}</span>
            </li>
          );
        })}
      </ul>
      {more}
    </div>
  );
}

export function ChooseColumnsView({ session, state, running }: PanelProps<ChooseColumnsSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  const { header, columns, format, numbers } = state.settings;
  /** The table as it will be. */
  const picked = (sheet: SheetFacts): SheetFacts | undefined => {
    const whole = [sheet.first, ...sheet.preview.slice(1)];
    // Only the first columns of the other rows are sent to the page.
    const rows = pickColumns(whole, columns, header);
    return rows && { ...sheet, first: header ? rows[0]!.map(cellText) : rows[0]!, preview: rows, width: rows[0]!.length };
  };
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => {
        const sheet = sheetOf(asReady(source), state.edits);
        const result = sheet.rows > 0 ? picked(sheet) : sheet;
        return (
          <TableFile key={source.id} session={session} state={state} running={running} source={source}>
            {result && <Preview sheet={result} header={header} numbers={numbers && format === "xlsx"} label={say(t.tables.preview, { file: source.path })} />}
          </TableFile>
        );
      })}
    </>
  );
}

export function CleanView({ session, state, running }: PanelProps<CleanSettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => {
        const { cleaning } = source.facts.table;
        const changes = cleaning && [cleaning.cells > 0 && say(t.clean.cells, { count: cleaning.cells }), cleaning.rows > 0 && say(t.clean.rows, { count: cleaning.rows }), cleaning.columns > 0 && say(t.clean.emptied, { count: cleaning.columns })].filter((text) => text !== false);
        return (
          <TableFile key={source.id} session={session} state={state} running={running} source={source}>
            {changes && changes.length > 0 && <ul className="name-chips">{changes.map((text) => <li key={text}>{text}</li>)}</ul>}
            <Before sheet={sheetOf(asReady(source), state.edits)} settings={state.settings} label={say(t.tables.preview, { file: source.path })} />
          </TableFile>
        );
      })}
    </>
  );
}

const shownRows = 12;
/** The first rows as they will be, with every changed value marked. */
function Before({ sheet, settings, label }: { sheet: SheetFacts; settings: CleanSettings; label: string }) {
  const { t, say } = useLanguage();
  if (sheet.rows === 0) return <p className="hint">{t.tables.empty}</p>;
  const names = columnsOf(sheet, settings.header);
  const before = [sheet.first, ...sheet.preview.slice(1)];
  // Rows and columns stay in place here, so that each value can be compared with the one it replaces.
  const after = cleanTable(before, { ...cleanRuleOf(settings), emptyRows: false, emptyColumns: false })?.rows;
  if (!after) return null;
  const width = Math.min(names.length, 30);
  const start = settings.header ? 1 : 0;
  const cell = (row: number, column: number) => {
    const [old, own] = [cellText(before[row]![column]), cellText(after[row]![column])];
    return old === own ? <bdi>{own}</bdi> : <><mark className="cleaned"><bdi>{own}</bdi></mark><span className="unseen"> {say(t.clean.was, { value: old })}</span></>;
  };
  const hidden = sheet.rows - Math.min(sheet.rows, shownRows + start);
  return (
    <>
      <div className="sheet" tabIndex={0} role="region" aria-label={label}>
        <table>
          <thead><tr>{names.slice(0, width).map((name, column) => <th key={name} scope="col">{settings.header ? cell(0, column) : <bdi>{name}</bdi>}</th>)}</tr></thead>
          <tbody>
            {after.slice(start, shownRows + start).map((row, at) => <tr key={at} data-empty={(settings.emptyRows && row.every((own) => cellText(own).trim() === "")) || undefined}>{names.slice(0, width).map((name, column) => <td key={name}>{cell(at + start, column)}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      {hidden > 0 && <p className="hint">{say(t.tables.moreRows, { count: hidden })}</p>}
    </>
  );
}

export function SummaryView({ session, state, running }: PanelProps<SummarySettings>) {
  const { t, say } = useLanguage();
  const open = state.sources.filter(isOpen);
  const { header, by, value, measures } = state.settings;
  return (
    <>
      <section className="listing panel"><FileBar session={session as never} state={state} running={running}>{say(t.counts.files, { count: open.length })}</FileBar></section>
      {open.map((source) => {
        const { summary } = source.facts.table;
        const labels = by.length > 0 ? by : columnsOf(sheetOf(asReady(source), state.edits), header).slice(0, 1);
        const shown = measures.filter((measure) => measure === "count" || value !== "");
        return (
          <TableFile key={source.id} session={session} state={state} running={running} source={source}>
            {summary && summary.rows > 0 && (
              <>
                {summary.skipped > 0 && <p className="warning">{say(t.summary.skipped, { count: summary.skipped })}</p>}
                <div className="sheet" tabIndex={0} role="region" aria-label={say(t.summary.preview, { file: source.path })}>
                  <table>
                    <thead><tr>{labels.map((name) => <th key={name} scope="col"><bdi>{name}</bdi></th>)}{shown.map((measure) => <th key={`=${measure}`} scope="col" data-number>{t.summary.measures[measure]}</th>)}</tr></thead>
                    <tbody>{summary.preview.map((row, at) => <tr key={at}>{row.map((own, column) => <td key={column} data-number={column >= labels.length || undefined}><bdi>{cellText(own) || (column < labels.length ? t.splitTable.empty : "")}</bdi></td>)}</tr>)}</tbody>
                  </table>
                </div>
                {summary.rows > summary.preview.length && <p className="hint">{say(t.tables.moreRows, { count: summary.rows - summary.preview.length })}</p>}
              </>
            )}
          </TableFile>
        );
      })}
    </>
  );
}
