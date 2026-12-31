"use client";
import { useCards } from "../site/site.ts";
import { useLanguage } from "./language.tsx";
import type { ToolCard } from "./tool-cards.ts";
import { ToolFinder } from "./tool-finder.tsx";

export function Catalog({ cards }: { cards: readonly ToolCard[] }) {
  const { t } = useLanguage();
  return (
    <div className="catalog">
      <h1>{t.catalog.title}</h1>
      <p className="lead">{t.catalog.description}</p>
      <ToolFinder cards={useCards(cards)} />
    </div>
  );
}
