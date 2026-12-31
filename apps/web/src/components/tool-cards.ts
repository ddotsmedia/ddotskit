import type { Studio } from "@ddotskit/tools/catalog";
import type { Messages } from "../i18n/en.ts";

export type { Studio };
export const studios = ["image", "files", "pdf", "tables", "developer", "design"] as const satisfies Studio[];

export type Slug = keyof Messages["tools"];

/** What the page needs to list a tool. Prepared while building, so lists load no tool code. */
export interface ToolCard {
  slug: Slug;
  studio: Studio;
  acceptedTypes: readonly string[];
  /** Folds the website image pack in with the tools without pretending that it is one of the 24. */
  outputTypes: readonly string[];
}

export const packSlug = "website-image-pack";
export const toolPage = (slug: string) => (slug === packSlug ? `/${packSlug}/` : `/tools/${slug}/`);
