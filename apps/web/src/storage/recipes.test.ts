import "fake-indexeddb/auto";
import { defaultPackSettings, fromRecipe, toRecipe } from "@ddotskit/tools/website-pack";
import { beforeEach, expect, it, vi } from "vitest";
import { deleteEverything, deleteRecipe, findRecipe, listRecipes, saveRecipe } from "./recipes.ts";

beforeEach(async () => {
  vi.stubGlobal("localStorage", { clear: vi.fn() });
  await deleteEverything();
});

it("keeps recipes, newest first, until they are deleted", async () => {
  vi.spyOn(Date, "now").mockReturnValueOnce(1).mockReturnValueOnce(2);
  await saveRecipe(toRecipe("a", "Shop", { ...defaultPackSettings, quality: 60 }));
  await saveRecipe(toRecipe("b", "Blog", defaultPackSettings));
  expect((await listRecipes()).map(({ id }) => id)).toEqual(["b", "a"]);
  expect(fromRecipe((await findRecipe("a"))!)?.quality).toBe(60);
  await deleteRecipe("a");
  expect(await findRecipe("a")).toBeUndefined();
});

it("lists a recipe from a newer version without opening it", async () => {
  await saveRecipe({ ...toRecipe("a", "Shop", defaultPackSettings), schemaVersion: 2 as 1 });
  expect(await listRecipes()).toEqual([{ id: "a", recipe: undefined }]);
});

it("deletes everything", async () => {
  await saveRecipe(toRecipe("a", "Shop", defaultPackSettings));
  await deleteEverything();
  expect(await listRecipes()).toEqual([]);
  expect(localStorage.clear).toHaveBeenCalled();
});
