"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { installedStudios } from "../offline/studios.ts";
import { useCards } from "../site/site.ts";
import { useLanguage } from "./language.tsx";
import type { Studio, ToolCard } from "./tool-cards.ts";
import { ToolList } from "./tool-list.tsx";

/** Shown in place of a page that was not downloaded, when there is no internet. */
export function OfflinePage({ cards }: { cards: readonly ToolCard[] }) {
  const { t, to } = useLanguage();
  const [studios, setStudios] = useState<Studio[]>([]);
  useEffect(() => void installedStudios().then(setStudios, () => undefined), []);
  const usable = useCards(cards).filter(({ studio }) => studios.includes(studio));
  return (
    <div className="catalog">
      <h1>{t.offline.pageTitle}</h1>
      <p className="lead">{usable.length > 0 ? t.offline.pageText : t.offline.pageEmpty}</p>
      <ToolList cards={usable} />
      {usable.length === 0 && <Link prefetch={false} className="button" href={to("/settings/#offline")}>{t.offline.title}</Link>}
    </div>
  );
}
