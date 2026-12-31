import type { ToolCard } from "./tool-cards.ts";
import type { Messages } from "../i18n/en.ts";

/** Ignores letter case, accents, Arabic vowel marks and the usual spelling variants. */
export const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\p{M}\u0640]/gu, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}:]+/gu, " ")
    .trim();

const words = (text: string) => plain(text).split(" ").filter(Boolean);
// People write whole requests, such as "make a photo smaller". These words say nothing about the tool.
const fillers = new Set(words("a an the to my of in for make how do i is and with من في الى على كيف"));

/** Tools where every search word starts some word of the tool's text, best match first. */
export function findTools(cards: readonly ToolCard[], messages: Messages["tools"], query: string): ToolCard[] {
  const all = words(query);
  const meaningful = all.filter((word) => !fillers.has(word));
  const wanted = meaningful.length > 0 ? meaningful : all;
  if (wanted.length === 0) return [...cards];
  return cards
    .map((card) => {
      const { name, description, terms } = messages[card.slug];
      const fields = [words(name), words(terms), words(description)];
      let score = 0;
      for (const word of wanted) {
        // Arabic joins the article to the word, so "الصور" must also find "صور".
        const variants = word.startsWith("ال") && word.length > 4 ? [word, word.slice(2)] : [word];
        const places = fields.map((list) => list.findIndex((own) => variants.some((variant) => own.startsWith(variant) || own.replace(/^ال/, "").startsWith(variant))));
        const field = places.findIndex((place) => place !== -1);
        if (field === -1) return undefined;
        // Terms are listed with the most typical first, which settles ties.
        score += field + places[field]! / 100;
      }
      return { card, score };
    })
    .filter((match) => match !== undefined)
    .sort((a, b) => a.score - b.score)
    .map(({ card }) => card);
}
