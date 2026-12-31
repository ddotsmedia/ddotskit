"use client";
import { useId, useState } from "react";
import { findTools } from "./find-tools.ts";
import { useLanguage } from "./language.tsx";
import { studios, type ToolCard } from "./tool-cards.ts";
import { ToolGroups } from "./tool-groups.tsx";
import { ToolList } from "./tool-list.tsx";
import { useStarted } from "./use-started.ts";

const options = ["all", ...studios] as const;

/** Search and studio filter. Used by the Tools page and by the search window. */
export function ToolFinder({ cards, onFollow }: { cards: readonly ToolCard[]; onFollow?: () => void }) {
  const { t, say } = useLanguage();
  const id = useId();
  const started = useStarted();
  const [query, setQuery] = useState("");
  const [studio, setStudio] = useState<(typeof options)[number]>("all");
  const found = findTools(cards, t.tools, query).filter((card) => studio === "all" || card.studio === studio);
  return (
    <div className="finder">
      <div className="finder-bar">
        <label htmlFor={`${id}-query`}>{t.catalog.search}</label>
        <input id={`${id}-query`} type="search" autoComplete="off" disabled={!started} placeholder={t.catalog.placeholder} value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="segments" data-count={options.length} role="radiogroup" aria-label={t.catalog.studio}>
          {options.map((option) => (
            <label key={option}>
              <input type="radio" name={`${id}-studio`} disabled={!started} checked={studio === option} onChange={() => setStudio(option)} />
              <span>{option === "all" ? t.catalog.all : t.catalog.studios[option]}</span>
            </label>
          ))}
        </div>
      </div>
      <p className="hint" role="status">{found.length > 0 ? say(t.catalog.found, { count: found.length }) : say(t.catalog.none, { query })}</p>
      {query.trim() === "" && studio === "all" ? <ToolGroups cards={cards} level={2} {...(onFollow && { onFollow })} /> : <ToolList cards={found} {...(onFollow && { onFollow })} />}
    </div>
  );
}
