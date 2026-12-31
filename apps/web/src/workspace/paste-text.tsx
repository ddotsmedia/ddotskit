"use client";
import type { AddedFile } from "@ddotskit/tools/runtime";
import { useId, useState } from "react";
import { useLanguage } from "../components/language.tsx";

/** For text that is on the clipboard and not in a file, such as the answer of a web service. */
export function PasteText({ name, disabled, onFiles }: { name: string; disabled: boolean; onFiles: (files: AddedFile[]) => void }) {
  const { t } = useLanguage();
  const id = useId();
  const [text, setText] = useState("");
  return (
    <form
      className="paste"
      onSubmit={(event) => {
        event.preventDefault();
        onFiles([{ file: new File([text], name, { type: "application/json" }) }]);
        setText("");
      }}
    >
      <label htmlFor={id}>{t.json.paste}</label>
      <textarea id={id} rows={4} dir="ltr" spellCheck={false} autoCapitalize="off" autoComplete="off" disabled={disabled} value={text} onChange={(event) => setText(event.target.value)} />
      <button type="submit" disabled={disabled || text.trim() === ""}>{t.json.usePasted}</button>
    </form>
  );
}
