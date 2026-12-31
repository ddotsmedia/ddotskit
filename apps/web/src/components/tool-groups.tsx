"use client";
import { useShortcuts } from "../storage/shortcuts.ts";
import { useLanguage } from "./language.tsx";
import { studios, type ToolCard } from "./tool-cards.ts";
import { ToolList } from "./tool-list.tsx";

interface ToolGroupsProps {
  cards: readonly ToolCard[];
  onFollow?: () => void;
  level: 2 | 3;
}

/** Every tool under its studio, after the ones this person uses. */
export function ToolGroups({ cards, onFollow, level }: ToolGroupsProps) {
  const { t } = useLanguage();
  const { favourites, recent } = useShortcuts();
  const own = [...new Set([...favourites, ...recent])].flatMap((slug) => cards.find((card) => card.slug === slug) ?? []);
  const Title = level === 2 ? "h2" : "h3";
  const follow = onFollow && { onFollow };
  return (
    <div className="groups">
      {own.length > 0 && (
        <section data-own>
          <Title>{t.catalog.own}</Title>
          <ToolList cards={own} compact level={level === 2 ? 3 : 4} {...follow} />
        </section>
      )}
      {studios.map((studio) => (
        <section key={studio}>
          <Title>{t.catalog.studios[studio]}</Title>
          <ToolList cards={cards.filter((card) => card.studio === studio)} level={level === 2 ? 3 : 4} {...follow} />
        </section>
      ))}
    </div>
  );
}
