import { decodeRecipe, type Recipe } from "@ddotskit/engine";
import type { Session } from "@ddotskit/tools/runtime";
import { findRecipe } from "../storage/recipes.ts";

export interface OpenRecipe {
  /** Set once the recipe has been saved, so saving again updates it. */
  id?: string;
  name: string;
}

const open = new Map<string, OpenRecipe>();
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((listener) => listener());

/** Kept outside the page, so visiting Settings does not lose the recipe's name. */
export const openRecipes = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: (slug: string) => open.get(slug),
  set(slug: string, recipe: OpenRecipe) {
    open.set(slug, recipe);
    publish();
  },
  clear() {
    open.clear();
    publish();
  },
};

/** Opens the recipe named after `#` in the address. Returns undefined when there is none. */
export async function openFromAddress(session: Session<unknown>, hash: string): Promise<{ name: string } | "failed" | undefined> {
  const address = new URLSearchParams(hash.slice(1));
  const saved = address.get("saved");
  const shared = address.get("recipe");
  if (!saved && !shared) return undefined;
  let recipe: Recipe | undefined;
  if (saved) recipe = await findRecipe(saved).catch(() => undefined);
  else {
    const result = decodeRecipe(shared!);
    if (result.ok) recipe = result.recipe;
  }
  const settings = recipe && session.workflow.fromRecipe(recipe);
  if (!recipe || !settings || !session.change(settings)) return "failed";
  // A shared recipe becomes a new one when saved. It never replaces a recipe on this device.
  openRecipes.set(session.workflow.slug, saved ? { id: saved, name: recipe.name } : { name: recipe.name });
  return { name: recipe.name };
}
