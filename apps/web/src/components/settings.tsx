"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import { deleteEverything } from "../storage/recipes.ts";
import { OfflineStudios } from "../offline/offline-studios.tsx";
import { removeAllStudios } from "../offline/studios.ts";
import { openRecipes } from "../workspace/open-recipe.ts";
import { useLanguage } from "./language.tsx";
import { readTheme, setTheme, subscribeToTheme, themes } from "./theme.ts";

export function Settings() {
  const { t } = useLanguage();
  const theme = useSyncExternalStore(subscribeToTheme, readTheme, () => "system" as const);
  const dialog = useRef<HTMLDialogElement>(null);
  const [cleared, setCleared] = useState(0);
  const [outcome, setOutcome] = useState<"cleared" | "clearFailed">();

  async function clear() {
    dialog.current?.close();
    // Loaded on demand, because this page otherwise needs no tool code.
    (await import("../workspace/session.ts")).forgetSessions();
    openRecipes.clear();
    setTheme("system");
    setOutcome(await Promise.all([deleteEverything(), removeAllStudios()]).then(() => "cleared" as const, () => "clearFailed" as const));
    setCleared((count) => count + 1);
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
      <OfflineStudios cleared={cleared} />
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
