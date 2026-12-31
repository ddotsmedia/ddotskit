"use client";
import { hashText, longestText, textHashes, type HashSettings } from "@ddotskit/tools/data";
import { useDeferredValue, useEffect, useId, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import { useStarted } from "../../components/use-started.ts";
import { CopyButton } from "../copy-button.tsx";
import type { PanelProps } from "../ui.ts";

const plainField = { dir: "auto", spellCheck: false, autoCapitalize: "off", autoComplete: "off" } as const;

export function HashView({ session, state: { settings, edits } }: PanelProps<HashSettings>) {
  const { t, say } = useLanguage();
  const id = useId();
  const started = useStarted();
  const [text, key] = [edits.text ?? "", edits.password ?? ""];
  const wanted = useDeferredValue(text);
  const [hashes, setHashes] = useState<string[]>();
  useEffect(() => {
    let current = true;
    void Promise.all(textHashes.map((hash) => hashText(wanted, hash, settings.form, key))).then((made) => current && setHashes(made));
    return () => void (current = false);
  }, [wanted, key, settings.form]);
  return (
    <>
      <section className="listing panel">
        <div className="field">
          <label htmlFor={id}><h2>{t.hash.text}</h2></label>
          <textarea id={id} rows={6} {...plainField} maxLength={longestText} disabled={!started} value={text} onChange={(event) => session.edit({ text: event.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-key`}><h2>{t.hash.key}</h2></label>
          <input id={`${id}-key`} type="text" {...plainField} disabled={!started} aria-describedby={`${id}-hint`} value={key} onChange={(event) => session.edit({ password: event.target.value })} />
          <p id={`${id}-hint`} className="hint">{t.hash.keyHint}</p>
        </div>
      </section>
      <section className="listing panel" aria-labelledby={`${id}-result`}>
        <h2 id={`${id}-result`}>{key === "" ? t.hash.result : t.hash.signed}</h2>
        {text === "" && <p className="hint">{t.hash.empty}</p>}
        <ul className="hashes">
          {textHashes.map((hash, at) => {
            const name = key === "" ? hash : `HMAC ${hash}`;
            return (
              <li key={hash}>
                <div><strong><bdi dir="ltr">{name}</bdi></strong><CopyButton text={hashes?.[at] ?? ""} label={say(t.hash.copy, { name })}>{t.checksums.copyShort}</CopyButton></div>
                <code dir="ltr">{hashes?.[at] ?? "…"}</code>
                {hash === "SHA-1" && <p className="hint">{t.checksums.weak}</p>}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
