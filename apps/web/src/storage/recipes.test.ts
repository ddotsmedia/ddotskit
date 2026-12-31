import "fake-indexeddb/auto";
import { websitePack } from "@ddotskit/tools/website-pack";
import { openDB } from "idb";
import { beforeEach, expect, it, vi } from "vitest";
import { deleteEverything, deleteRecipe, findRecipe, listRecipes, saveRecipe } from "./recipes.ts";

beforeEach(async () => {
  vi.stubGlobal("localStorage", { clear: vi.fn() });
  await deleteEverything();
});

it("keeps recipes, newest first, until they are deleted", async () => {
  vi.spyOn(Date, "now").mockReturnValueOnce(1).mockReturnValueOnce(2);
  await saveRecipe(websitePack.toRecipe("a", "Shop", { ...websitePack.defaults, quality: 60 }));
  await saveRecipe(websitePack.toRecipe("b", "Blog", websitePack.defaults));
  expect((await listRecipes()).map(({ id }) => id)).toEqual(["b", "a"]);
  expect(websitePack.fromRecipe((await findRecipe("a"))!)?.quality).toBe(60);
  await deleteRecipe("a");
  expect(await findRecipe("a")).toBeUndefined();
});

it("lists a recipe from a newer version without opening it", async () => {
  const newer = { ...websitePack.toRecipe("a", "Shop", websitePack.defaults), schemaVersion: 2 as 1 };
  await expect(saveRecipe(newer)).rejects.toThrow();
  // As another tab with a newer version of the website would.
  await listRecipes();
  const db = await openDB("ddotskit", 1);
  await db.put("recipes", { id: "a", savedAt: 1, recipe: newer });
  db.close();
  expect(await listRecipes()).toEqual([{ id: "a", recipe: undefined }]);
});

it("deletes everything", async () => {
  await saveRecipe(websitePack.toRecipe("a", "Shop", websitePack.defaults));
  await deleteEverything();
  expect(await listRecipes()).toEqual([]);
  expect(localStorage.clear).toHaveBeenCalled();
});
