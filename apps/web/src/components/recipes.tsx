"use client";
import { encodeRecipe, type Recipe } from "@ddotskit/engine";
import { fromRecipe } from "@ddotskit/tools/website-pack";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { deleteRecipe, listRecipes, saveRecipe, type SavedRecipe } from "../storage/recipes.ts";
import { formatNames } from "../workspace/format-names.ts";
import { useLanguage } from "./language.tsx";

export function Recipes() {
  const { t, say, to } = useLanguage();
  const [recipes, setRecipes] = useState<SavedRecipe[] | "loading" | "failed">("loading");
  const [removed, setRemoved] = useState<Recipe>();
  const [copy, setCopy] = useState<{ id: string; worked: boolean }>();
  const load = useCallback(() => listRecipes().then(setRecipes, () => setRecipes("failed")), []);
  useEffect(() => void load(), [load]);

  async function remove({ id, recipe }: SavedRecipe) {
    await deleteRecipe(id);
    setRemoved(recipe);
    await load();
  }
  async function restore(recipe: Recipe) {
    await saveRecipe(recipe);
    setRemoved(undefined);
    await load();
  }
  async function copyLink(recipe: Recipe) {
    const link = `${location.origin}${to("/website-image-pack/")}#recipe=${encodeRecipe(recipe)}`;
    const worked = await navigator.clipboard.writeText(link).then(() => true, () => false);
    setCopy({ id: recipe.id, worked });
  }
  function summary(recipe: Recipe) {
    const settings = fromRecipe(recipe);
    if (!settings) return t.recipes.unreadable;
    const values = { widths: settings.widths.join(", "), format: formatNames[settings.format], quality: settings.quality };
    return say(settings.format === "image/png" ? t.recipes.summary : t.recipes.summaryQuality, values);
  }

  return (
    <div className="text-page">
      <h1>{t.recipes.title}</h1>
      <p className="lead">{t.recipes.intro}</p>
      <div role="status">
        {removed && (
          <p className="notice">
            {say(t.recipes.removed, { name: removed.name })}
            <button type="button" onClick={() => void restore(removed)}>{t.recipes.undo}</button>
          </p>
        )}
      </div>
      {recipes === "loading" && <p>{t.recipes.loading}</p>}
      {recipes === "failed" && <p>{t.recipes.failed}</p>}
      {Array.isArray(recipes) && recipes.length === 0 && (
        <p>{t.recipes.empty} <Link prefetch={false} href={to("/website-image-pack/")}>{t.home.openPack}</Link></p>
      )}
      {Array.isArray(recipes) && recipes.length > 0 && (
        <ul className="recipe-list">
          {recipes.map((saved) => (
            <li key={saved.id}>
              <div>
                {saved.recipe && <h2 dir="auto">{saved.recipe.name}</h2>}
                <p>{saved.recipe ? summary(saved.recipe) : t.recipes.unreadable}</p>
              </div>
              <div className="row">
                {saved.recipe && fromRecipe(saved.recipe) && (
                  <>
                    <Link prefetch={false} className="button" href={`${to("/website-image-pack/")}#saved=${encodeURIComponent(saved.id)}`}>{t.recipes.open}</Link>
                    <button type="button" onClick={() => void copyLink(saved.recipe!)}>{t.recipes.copy}</button>
                  </>
                )}
                <button type="button" onClick={() => void remove(saved)}>{t.recipes.remove}</button>
              </div>
              <p className="copy-status" role="status">{copy?.id === saved.id && (copy.worked ? t.recipes.copied : t.recipes.copyFailed)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
