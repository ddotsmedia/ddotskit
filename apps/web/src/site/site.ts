import { arrange, emptySite, readSite, type Site } from "@ddotskit/site";
import { useMemo, useSyncExternalStore } from "react";
import type { ToolCard } from "../components/tool-cards.ts";

let site = emptySite;
let asked = false;
const listeners = new Set<() => void>();

/** Read once for each page load, so nothing changes under a person who is working. Without an answer, every tool stays on. */
async function load() {
  try {
    const response = await fetch("/site.json", { cache: "no-cache" });
    if (response.ok) site = readSite(await response.json());
  } catch {
    return;
  }
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!asked) void load();
  asked = true;
  return () => void listeners.delete(listener);
}
export const useSite = (): Site => useSyncExternalStore(subscribe, () => site, () => emptySite);

export function useCards(cards: readonly ToolCard[]): ToolCard[] {
  const own = useSite();
  return useMemo(() => arrange(cards, own), [cards, own]);
}
