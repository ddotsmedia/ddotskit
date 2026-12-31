import { useSyncExternalStore } from "react";
import type { Slug } from "../components/tool-cards.ts";

/** Names of tools only. Nothing about a file is ever kept. */
export interface Shortcuts {
  favourites: readonly Slug[];
  recent: readonly Slug[];
}
const key = "tools";
const none: Shortcuts = { favourites: [], recent: [] };
const mostRecent = 6;
const changed = "shortcutschange";

let last: { text: string | null; value: Shortcuts } = { text: null, value: none };
export function readShortcuts(): Shortcuts {
  let text: string | null;
  try {
    text = localStorage.getItem(key);
  } catch {
    return last.value;
  }
  if (text === last.text) return last.value;
  const names = (value: unknown) => (Array.isArray(value) ? value.filter((name): name is Slug => typeof name === "string") : []);
  let value = none;
  try {
    const stored = JSON.parse(text ?? "{}") as Partial<Record<keyof Shortcuts, unknown>> | null;
    value = { favourites: names(stored?.favourites), recent: names(stored?.recent) };
  } catch {
    // Damaged data counts as none.
  }
  last = { text, value };
  return value;
}
function write(value: Shortcuts) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
  dispatchEvent(new Event(changed));
}
export function toggleFavourite(slug: Slug) {
  const { favourites, recent } = readShortcuts();
  write({ recent, favourites: favourites.includes(slug) ? favourites.filter((name) => name !== slug) : [...favourites, slug] });
}
export function rememberTool(slug: Slug) {
  const { favourites, recent } = readShortcuts();
  if (recent[0] !== slug) write({ favourites, recent: [slug, ...recent.filter((name) => name !== slug)].slice(0, mostRecent) });
}
function subscribe(listener: () => void) {
  addEventListener(changed, listener);
  // Another tab changed them.
  addEventListener("storage", listener);
  return () => {
    removeEventListener(changed, listener);
    removeEventListener("storage", listener);
  };
}
export const useShortcuts = () => useSyncExternalStore(subscribe, readShortcuts, () => none);
