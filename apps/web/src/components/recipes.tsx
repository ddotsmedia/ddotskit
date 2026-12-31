"use client";
import { encodeRecipe, type Recipe } from "@ddotskit/engine";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { deleteRecipe, listRecipes, saveRecipe, type SavedRecipe } from "../storage/recipes.ts";
import { readTool } from "../workspace/recipe-summary.ts";
import { useLanguage } from "./language.tsx";
import { toolPage } from "./tool-cards.ts";

export function Recipes() {
  const language = useLanguage();
  const { t, say, to } = language;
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
  async function copyLink(slug: string, recipe: Recipe) {
    const link = `${location.origin}${to(toolPage(slug))}#recipe=${encodeRecipe(recipe)}`;
    const worked = await navigator.clipboard.writeText(link).then(() => true, () => false);
    setCopy({ id: recipe.id, worked });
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
        <p>{t.recipes.empty} <Link prefetch={false} href={to("/tools/")}>{t.home.allTools}</Link></p>
      )}
      {Array.isArray(recipes) && recipes.length > 0 && (
        <ul className="recipe-list">
          {recipes.map((saved) => {
            const { id, recipe } = saved;
            const tool = recipe && readTool(recipe, language);
            return (
              <li key={id}>
                <div>
                  {recipe && <h2 dir="auto">{recipe.name}</h2>}
                  <p>{tool ? <>{t.tools[tool.slug].name}{tool.summary && <>: <span>{tool.summary}</span></>}</> : t.recipes.unreadable}</p>
                </div>
                <div className="row">
                  {recipe && tool && (
                    <>
                      <Link prefetch={false} className="button" href={`${to(toolPage(tool.slug))}#saved=${encodeURIComponent(id)}`}>{t.recipes.open}</Link>
                      <button type="button" onClick={() => void copyLink(tool.slug, recipe)}>{t.recipes.copy}</button>
                    </>
                  )}
                  <button type="button" onClick={() => void remove(saved)}>{t.recipes.remove}</button>
                </div>
                <p className="copy-status" role="status">{copy?.id === id && (copy.worked ? t.recipes.copied : t.recipes.copyFailed)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
