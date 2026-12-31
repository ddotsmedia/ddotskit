import { workflows } from "@ddotskit/tools/catalog";
import type { Slug, ToolCard } from "../components/tool-cards.ts";

export const toolCards = workflows.map((workflow): ToolCard => {
  const { slug, acceptedTypes, outputTypes } = workflow;
  return { slug: slug as Slug, studio: "studio" in workflow ? (workflow.studio as ToolCard["studio"]) : "image", acceptedTypes, outputTypes };
});
