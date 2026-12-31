import { decodeRecipe, type Recipe } from "@ddotskit/engine";
import { fromRecipe } from "@ddotskit/tools/website-pack";
import { findRecipe } from "../storage/recipes.ts";
import { getPackSession } from "./session.ts";

export interface OpenRecipe {
  /** Set once the recipe has been saved, so saving again updates it. */
  id?: string;
  name: string;
}

let open: OpenRecipe | undefined;
const listeners = new Set<() => void>();

/** Kept outside the page, so visiting Settings does not lose the recipe's name. */
export const openRecipe = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => open,
  set(next: OpenRecipe | undefined) {
    open = next;
    for (const listener of listeners) listener();
  },
};
export const forgetOpenRecipe = () => openRecipe.set(undefined);

/** Opens the recipe named after `#` in the address. Returns undefined when there is none. */
export async function openFromAddress(hash: string): Promise<{ name: string } | "failed" | undefined> {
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
  const settings = recipe && fromRecipe(recipe);
  if (!recipe || !settings || !getPackSession().change(settings)) return "failed";
  // A shared recipe becomes a new one when saved. It never replaces a recipe on this device.
  openRecipe.set(saved ? { id: saved, name: recipe.name } : { name: recipe.name });
  return { name: recipe.name };
}
