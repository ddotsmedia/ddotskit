"use client";
import type { Source } from "@ddotskit/tools/runtime";
import { cellText, columnsOf, joinedColumns, pickColumns, sheetOf, type ChooseColumnsSettings, type JoinSettings, type SheetFacts, type SplitTableSettings } from "@ddotskit/tools/tables";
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
