import type { Messages } from "../i18n/en.ts";

export type Slug = keyof Messages["tools"];

/** What the page needs to list a tool. Prepared while building, so lists load no tool code. */
export interface ToolCard {
  slug: Slug;
  studio: "image" | "files" | "pdf" | "tables";
  acceptedTypes: readonly string[];
  /** Folds the website image pack in with the tools without pretending that it is one of the 24. */
  outputTypes: readonly string[];
}

export const packSlug = "website-image-pack";
export const toolPage = (slug: string) => (slug === packSlug ? `/${packSlug}/` : `/tools/${slug}/`);
