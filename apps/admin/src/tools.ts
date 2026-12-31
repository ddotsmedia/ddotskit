import { workflows } from "@ddotskit/tools/catalog";
import { ar } from "../../web/src/i18n/ar.ts";
import { en } from "../../web/src/i18n/en.ts";

export const studios = Object.entries(en.catalog.studios) as [string, string][];
export const company = en.footer.company;

/** Every tool of the website, read from the same list as the website itself. */
export const tools = workflows.map((workflow) => {
  const slug = workflow.slug as keyof typeof en.tools;
  return { slug: slug as string, studio: (("studio" in workflow && workflow.studio) || "image") as string, name: en.tools[slug].name, arabic: ar.tools[slug].name, page: slug === "website-image-pack" ? `/${slug}/` : `/tools/${slug}/` };
});
export const nameOf = (slug: string) => tools.find((tool) => tool.slug === slug)?.name ?? slug;
