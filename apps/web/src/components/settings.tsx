"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import { deleteEverything } from "../storage/recipes.ts";
import { getPackSession } from "../workspace/session.ts";
import { forgetOpenRecipe } from "../workspace/open-recipe.ts";
import { useLanguage } from "./language.tsx";
import { readTheme, setTheme, subscribeToTheme, themes } from "./theme.ts";

export function Settings() {
  const { t } = useLanguage();
  const theme = useSyncExternalStore(subscribeToTheme, readTheme, () => "system" as const);
  const dialog = useRef<HTMLDialogElement>(null);
  const [outcome, setOutcome] = useState<"cleared" | "clearFailed">();

  async function clear() {
    dialog.current?.close();
    const session = getPackSession();
    session.resetToDefaults();
    // Also forgets the undo history, so it comes last.
    session.clear();
    forgetOpenRecipe();
    setTheme("system");
    setOutcome(await deleteEverything().then(() => "cleared" as const, () => "clearFailed" as const));
  }

  return (
    <div className="text-page">
      <h1>{t.settings.title}</h1>
      <fieldset className="choices">
        <legend>{t.settings.appearance}</legend>
        {themes.map((option) => (
          <label key={option}>
            <input type="radio" name="theme" checked={theme === option} onChange={() => setTheme(option)} />
            {t.settings.themes[option]}
          </label>
        ))}
      </fieldset>
      <section>
        <h2>{t.settings.data}</h2>
        <p>{t.settings.dataText}</p>
        <button type="button" className="danger" onClick={() => dialog.current?.showModal()}>{t.settings.clear}</button>
        <p role="status">{outcome && t.settings[outcome]}</p>
      </section>
      <dialog ref={dialog} aria-labelledby="confirm-title">
        <h2 id="confirm-title">{t.settings.confirmTitle}</h2>
        <p>{t.settings.confirmText}</p>
        <div className="row">
          <button type="button" className="danger" onClick={() => void clear()}>{t.settings.confirm}</button>
          <button type="button" onClick={() => dialog.current?.close()}>{t.settings.keep}</button>
        </div>
      </dialog>
    </div>
  );
}
