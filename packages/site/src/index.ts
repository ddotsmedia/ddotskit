/** What the owner can change without a new version of the website. It is published as /site.json, which anyone can read. */
export interface Both {
  en: string;
  ar: string;
}
export interface Notice extends Both {
  tone: "info" | "warning";
  /** A page of the website, such as /tools/, or an https address. */
  link: string;
  /** Moments in ISO format. Empty means no limit. */
  from: string;
  until: string;
}
export interface Site {
  /** Counts the published versions, so that two copies can be compared. */
  revision: number;
  /** Names of tools. A tool that is in none of the lists is on, and stands after the ordered ones. */
  off: string[];
  featured: string[];
  order: string[];
  notice: Notice | null;
  company: { name: string; email: string; phone: string; details: Both };
  terms: Both;
}

export const emptySite: Site = {
  revision: 0,
  off: [],
  featured: [],
  order: [],
  notice: null,
  company: { name: "", email: "", phone: "", details: { en: "", ar: "" } },
  terms: { en: "", ar: "" },
};

const record = (value: unknown) => (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" ? value : "");
const names = (value: unknown) => (Array.isArray(value) ? value.filter((name): name is string => typeof name === "string") : []);
const both = (value: unknown): Both => ({ en: text(record(value).en), ar: text(record(value).ar) });

/** The website shows a link only if it leads to a page of its own or to a secure address. */
export const safeLink = (link: string) => (/^(https:\/\/[^\s\\]+|\/([^\s\\/][^\s\\]*)?)$/.test(link) ? link : "");

/** Reads any input. Whatever is missing or damaged counts as not set, so a bad file can never stop the website. */
export function readSite(input: unknown): Site {
  const { revision, off, featured, order, notice, company, terms } = record(input);
  const own = record(company);
  const words = both(notice);
  const { tone, link, from, until } = record(notice);
  return {
    revision: Number(revision) || 0,
    off: names(off),
    featured: names(featured),
    order: names(order),
    notice: words.en && words.ar ? { ...words, tone: tone === "warning" ? tone : "info", link: safeLink(text(link)), from: text(from), until: text(until) } : null,
    company: { name: text(own.name), email: text(own.email), phone: text(own.phone), details: both(own.details) },
    terms: both(terms),
  };
}

/** The tools that are on, in the owner's order. */
export function arrange<Card extends { slug: string }>(cards: readonly Card[], { off, order }: Site): Card[] {
  const place = ({ slug }: Card) => (order.indexOf(slug) + 1 || Infinity);
  // Two unlisted tools would give NaN, which must count as equal.
  return cards.filter(({ slug }) => !off.includes(slug)).sort((a, b) => place(a) - place(b) || 0);
}

export const isShowing = ({ from, until }: Notice, now: number) => !(Date.parse(from) > now) && !(Date.parse(until) <= now);
export const hasLegal = ({ company: { email, phone, details }, terms }: Site) => Boolean(email || phone || details.en || terms.en);
