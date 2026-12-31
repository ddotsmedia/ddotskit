import { readRecipe, type Recipe } from "@ddotskit/engine";
import { deleteDB, openDB, type DBSchema } from "idb";

const databaseName = "ddotskit";

interface Schema extends DBSchema {
  recipes: { key: string; value: { id: string; savedAt: number; recipe: unknown } };
}

const database = () => openDB<Schema>(databaseName, 1, { upgrade: (db) => void db.createObjectStore("recipes", { keyPath: "id" }) });

export interface SavedRecipe {
  id: string;
  /** Missing when the stored copy is damaged or was written by a newer version. */
  recipe: Recipe | undefined;
}

/** Opens a connection for each task, so another tab can always clear or upgrade the data. */
async function withDatabase<Result>(task: (db: Awaited<ReturnType<typeof database>>) => Promise<Result>): Promise<Result> {
  const db = await database();
  try {
    return await task(db);
  } finally {
    db.close();
  }
}

export function listRecipes(): Promise<SavedRecipe[]> {
  return withDatabase(async (db) => {
    const rows = await db.getAll("recipes");
    return rows
      .sort((a, b) => b.savedAt - a.savedAt)
      .map(({ id, recipe }) => {
        const result = readRecipe(recipe);
        return { id, recipe: result.ok ? result.recipe : undefined };
      });
  });
}

export async function findRecipe(id: string): Promise<Recipe | undefined> {
  return (await listRecipes()).find((saved) => saved.id === id)?.recipe;
}

/** Refuses a recipe that could not be opened again. */
export async function saveRecipe(recipe: Recipe): Promise<void> {
  if (!readRecipe(recipe).ok) throw new Error("This recipe is not valid");
  await withDatabase(async (db) => void (await db.put("recipes", { id: recipe.id, savedAt: Date.now(), recipe })));
}

export function deleteRecipe(id: string): Promise<void> {
  return withDatabase((db) => db.delete("recipes", id));
}

export async function deleteEverything(): Promise<void> {
  localStorage.clear();
  await new Promise<void>((resolve, reject) => {
    deleteDB(databaseName, { blocked: () => reject(new Error("Another tab is using the data")) }).then(resolve, reject);
  });
}
