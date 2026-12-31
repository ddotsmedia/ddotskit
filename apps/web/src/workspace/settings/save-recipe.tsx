"use client";
import type { Session, Snapshot } from "@ddotskit/tools/runtime";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../components/language.tsx";
import { useStarted } from "../../components/use-started.ts";
import { saveRecipe } from "../../storage/recipes.ts";
import { openRecipes } from "../open-recipe.ts";

export function SaveRecipe({ session, settings, name, id }: { session: Session<unknown>; settings: Snapshot<unknown>["settings"]; name: string; id: string | undefined }) {
  const { t } = useLanguage();
  const started = useStarted();
  const { slug } = session.workflow;
  const [outcome, setOutcome] = useState<{ worked: boolean; settings: unknown; name: string }>();
  async function save(event: FormEvent) {
    event.preventDefault();
    const recipe = session.workflow.toRecipe(id ?? crypto.randomUUID(), name.trim(), settings);
    const worked = await saveRecipe(recipe).then(() => true, () => false);
    if (worked) openRecipes.set(slug, { id: recipe.id, name: recipe.name });
    setOutcome({ worked, settings, name: recipe.name });
  }
  const current = outcome && outcome.settings === settings && outcome.name === name.trim() ? outcome : undefined;
  return (
    <form className="stack" onSubmit={(event) => void save(event)}>
      <label htmlFor="recipe-name"><h3>{t.recipe.name}</h3></label>
      <input id="recipe-name" type="text" dir="auto" required disabled={!started} maxLength={80} value={name} onChange={(event) => openRecipes.set(slug, { ...(id && { id }), name: event.target.value })} />
      <button type="submit" disabled={!started || name.trim() === ""}>{t.recipe.save}</button>
      <p role="status" className={current?.worked === false ? "error" : "hint"}>{current && (current.worked ? t.recipe.saved : t.recipe.saveFailed)}</p>
    </form>
  );
}
