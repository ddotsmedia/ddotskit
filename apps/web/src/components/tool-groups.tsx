"use client";
import { useSite } from "../site/site.ts";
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
  const pick = (slugs: Iterable<string>) => [...slugs].flatMap((slug) => cards.find((card) => card.slug === slug) ?? []);
  const own = pick(new Set([...favourites, ...recent]));
  const featured = pick(useSite().featured);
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
      {featured.length > 0 && (
        <section data-featured>
          <Title>{t.catalog.featured}</Title>
          <ToolList cards={featured} level={level === 2 ? 3 : 4} {...follow} />
        </section>
      )}
      {studios.map((studio) => {
        const group = cards.filter((card) => card.studio === studio);
        return group.length > 0 && (
          <section key={studio}>
            <Title>{t.catalog.studios[studio]}</Title>
            <ToolList cards={group} level={level === 2 ? 3 : 4} {...follow} />
          </section>
        );
      })}
    </div>
  );
}
