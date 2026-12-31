import { tools, workflowBySlug } from "@ddotskit/tools/catalog";
import { Guide } from "../components/guide.tsx";
import { packSlug, type Slug } from "../components/tool-cards.ts";
import { ToolWorkspace } from "../workspace/tool-workspace.tsx";
import { ToolGate } from "../site/tool-gate.tsx";
import { toolCards } from "./tool-cards.ts";

export const toolParams = () => tools.all.map(({ slug }) => ({ slug }));

export function ToolPage({ slug }: { slug: Slug }) {
  const { limits, outputTypes } = workflowBySlug(slug)!;
  const next = new Set(tools.continuations({ outputTypes }).map((tool) => tool.slug));
  const { studio } = toolCards.find((card) => card.slug === slug)!;
  // The closest relatives first: tools of the same studio.
  const also = toolCards.filter((card) => card.slug !== slug && card.slug !== packSlug && next.has(card.slug)).sort((a, b) => Number(b.studio === studio) - Number(a.studio === studio)).slice(0, 3);
  return (
    <ToolGate slug={slug}>
      <ToolWorkspace key={slug} studio={studio} slug={slug} />
      <Guide slug={slug} limits={limits} also={also} />
    </ToolGate>
  );
}
