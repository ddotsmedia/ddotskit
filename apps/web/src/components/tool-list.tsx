"use client";
import Link from "next/link";
import type { ToolCard } from "./tool-cards.ts";
import { toolPage } from "./tool-cards.ts";
import { ToolGlyph } from "./tool-glyph.tsx";
import { useLanguage } from "./language.tsx";

export interface ToolListProps {
  cards: readonly ToolCard[];
  /** Hands files to the tool. Without it, each tool is a plain link. */
  onOpen?: (card: ToolCard) => void;
  /** Called when a link is followed, so a dialog can close. */
  onFollow?: () => void;
  level?: 2 | 3;
}

export function ToolList({ cards, onOpen, onFollow, level = 2 }: ToolListProps) {
  const { t, to } = useLanguage();
  const Name = level === 2 ? "h2" : "h3";
  return (
    <ul className="tool-list">
      {cards.map((card) => {
        const { name, description } = t.tools[card.slug];
        return (
          <li key={card.slug} data-studio={card.studio}>
            <ToolGlyph slug={card.slug} />
            <div>
              <Name>
                {onOpen ? (
                  <button type="button" className="cover" onClick={() => onOpen(card)}>{name}</button>
                ) : (
                  <Link prefetch={false} className="cover" href={to(toolPage(card.slug))} onClick={() => onFollow?.()}>{name}</Link>
                )}
              </Name>
              <p>{description}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
