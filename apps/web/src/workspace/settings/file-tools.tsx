"use client";
import { renameTokens, type CreateZipSettings, type ExtractZipSettings, type RenameSettings } from "@ddotskit/tools/files";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { NumberField, Segments, TextField, Tick } from "./fields.tsx";

const isolated = (text: string) => `\u2066${text}\u2069`;
const [base, index, date] = renameTokens.map((token) => isolated(`{${token}}`)) as [string, string, string];

export function RenamePanel({ session, state: { settings } }: PanelProps<RenameSettings>) {
  const { t, say } = useLanguage();
  const numberError = (max: number, min = 0) => say(t.rename.numberError, { min, max: String(max) });
  return (
    <>
      <TextField label={t.rename.pattern} value={settings.pattern} onCommit={(pattern) => session.change({ pattern })} hint={say(t.rename.patternHint, { base, index, date })} error={say(t.recipe.namesError, { tokens: [base, index, date].join(" ") })} />
      <div className="pair">
        <NumberField label={t.rename.start} value={settings.start} error={numberError(999_999)} onCommit={(start) => start !== null && session.change({ start })} />
        <NumberField label={t.rename.digits} value={settings.digits} error={numberError(6, 1)} onCommit={(digits) => digits !== null && session.change({ digits })} />
      </div>
      <TextField label={t.rename.find} value={settings.find} onCommit={(find) => session.change({ find })} />
      <TextField label={t.rename.replace} value={settings.replace} onCommit={(replace) => session.change({ replace })} />
      <Segments
        title={t.rename.letters}
        options={[{ value: "keep", label: t.rename.keep }, { value: "lower", label: t.rename.lower, name: t.rename.lowerLabel }, { value: "upper", label: t.rename.upper, name: t.rename.upperLabel }]}
        value={settings.letters}
        onChange={(letters) => session.change({ letters })}
      />
    </>
  );
}

export function CreateZipPanel({ session, state: { settings } }: PanelProps<CreateZipSettings>) {
  const { t } = useLanguage();
  return (
    <>
      <Tick label={t.zip.compress} hint={t.zip.compressHint} checked={settings.compress} onChange={(compress) => session.change({ compress })} />
      <Tick label={t.zip.manifest} hint={t.zip.manifestHint} checked={settings.manifest} onChange={(manifest) => session.change({ manifest })} />
    </>
  );
}

export function ExtractZipPanel({ session, state: { settings } }: PanelProps<ExtractZipSettings>) {
  const { t } = useLanguage();
  return <Tick label={t.extract.keepFolders} hint={t.extract.keepFoldersHint} checked={settings.keepFolders} onChange={(keepFolders) => session.change({ keepFolders })} />;
}
