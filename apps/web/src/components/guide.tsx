"use client";
import type { Workflow } from "@ddotskit/tools/runtime";
import { useCards } from "../site/site.ts";
import { useLanguage } from "./language.tsx";
import type { Slug, ToolCard } from "./tool-cards.ts";
import { ToolList } from "./tool-list.tsx";

export function Guide({ slug, limits, also: related }: { slug: Slug; limits: Workflow["limits"]; also: readonly ToolCard[] }) {
  const { t, say, bytes, number } = useLanguage();
  const also = useCards(related);
  const { steps, notes } = t.tools[slug];
  const { maxFiles, maxBytesPerFile, maxTotalBytes, maxPixelsPerFile, maxEntries, maxExpandedBytes, maxPagesPerFile, maxCells } = limits;
  // A tool that takes no files has nothing to limit.
  const lines = maxFiles === 0 ? [] : [
    say(t.guide.fileLimit, { count: maxFiles }),
    say(t.guide.sizeLimit, { size: bytes(maxBytesPerFile) }),
    maxTotalBytes && say(t.guide.totalLimit, { size: bytes(maxTotalBytes) }),
    maxPixelsPerFile && say(t.guide.pixelLimit, { megapixels: number(maxPixelsPerFile / 1e6) }),
    maxEntries && say(t.guide.entryLimit, { count: maxEntries }),
    maxPagesPerFile && say(t.guide.pageLimit, { count: maxPagesPerFile }),
    maxCells && say(t.guide.cellLimit, { count: maxCells }),
    maxEntries && maxExpandedBytes && say(t.guide.expandedLimit, { size: bytes(maxExpandedBytes) }),
  ].filter(Boolean);
  return (
    <div className="guide">
      <section>
        <h2>{t.guide.steps}</h2>
        <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
      <section>
        <h2>{t.guide.notes}</h2>
        <ul>{notes.map((note) => <li key={note}>{note}</li>)}</ul>
      </section>
      {lines.length > 0 && (
        <section>
          <h2>{t.guide.limits}</h2>
          <ul>{lines.map((line) => <li key={line as string}>{line}</li>)}</ul>
        </section>
      )}
      {also.length > 0 && (
        <section className="also">
          <h2>{t.guide.also}</h2>
          <ToolList cards={also} level={3} />
        </section>
      )}
    </div>
  );
}
