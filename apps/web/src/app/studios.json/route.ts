import { toolCards } from "../tool-cards.ts";

// Read by the build, which then removes it.
export const dynamic = "force-static";
export const GET = () => Response.json(Object.fromEntries(toolCards.map(({ slug, studio }) => [slug, studio])));
