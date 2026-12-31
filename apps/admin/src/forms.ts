import { arrange, emptySite, safeLink, type Notice, type Site } from "@ddotskit/site";
import { nameOf, studios, tools } from "./tools.ts";

/** Where the message about a wrong value belongs. */
export type Problems = Record<string, string>;
export interface Read<Value> {
  value: Value;
  problems: Problems;
}
export const mostFeatured = 6;

const clean = (form: URLSearchParams, name: string) =>
  (form.get(name) ?? "")
    .replace(/\r\n?/g, "\n")
    // Hidden characters that could turn the reading direction of the rest of the page.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();
function limit(problems: Problems, name: string, text: string, most: number) {
  if (text.length > most) problems[name] = `Use at most ${most} characters. This has ${text.length}.`;
}
function bothLanguages(problems: Problems, form: URLSearchParams, name: string, most: number) {
  const words = { en: clean(form, `${name}-en`), ar: clean(form, `${name}-ar`) };
  limit(problems, `${name}-en`, words.en, most);
  limit(problems, `${name}-ar`, words.ar, most);
  if (words.en && !words.ar) problems[`${name}-ar`] = "Add the Arabic text too. The website shows it to people who read Arabic.";
  if (words.ar && !words.en) problems[`${name}-en`] = "Add the English text too. The website shows it to people who read English.";
  return words;
}

export type ToolSettings = Pick<Site, "off" | "featured" | "order">;
export function readTools(form: URLSearchParams): Read<ToolSettings> {
  const known = new Set(tools.map(({ slug }) => slug));
  const listed = (name: string) => [...new Set(form.getAll(name))].filter((slug) => known.has(slug));
  const [on, featured, sent] = [listed("on"), listed("featured"), listed("order")];
  const problems: Problems = {};
  if (on.length === 0) problems.tools = "Leave at least one tool on.";
  const asleep = featured.filter((slug) => !on.includes(slug));
  if (asleep.length > 0) problems.featured = `${asleep.map(nameOf).join(", ")} cannot be featured while switched off.`;
  if (featured.length > mostFeatured) problems.featured = `Feature at most ${mostFeatured} tools.`;
  // The website sorts within each studio. Its usual order is not stored, so that new tools find their place.
  const usual = tools.map(({ slug }) => slug);
  const all = [...sent, ...usual.filter((slug) => !sent.includes(slug))];
  const arranged = studios.flatMap(([studio]) => all.filter((slug) => tools.find((tool) => tool.slug === slug)!.studio === studio));
  const standard = studios.flatMap(([studio]) => tools.filter((tool) => tool.studio === studio).map(({ slug }) => slug));
  return { value: { off: usual.filter((slug) => !on.includes(slug)), featured, order: arranged.join() === standard.join() ? [] : arranged }, problems };
}

/** The Emirates have no summer time, so the difference never changes. */
const zone = "+04:00";
const moment = (local: string) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local) && !Number.isNaN(Date.parse(`${local}:00${zone}`)) ? new Date(`${local}:00${zone}`).toISOString() : undefined);
export const local = (iso: string) => (Number.isNaN(Date.parse(iso)) ? "" : new Date(Date.parse(iso) + 4 * 3_600_000).toISOString().slice(0, 16));

export function readNotice(form: URLSearchParams, now = Date.now()): Read<{ shown: boolean; notice: Notice }> {
  const problems: Problems = {};
  const shown = form.get("shown") === "yes";
  const words = bothLanguages(problems, form, "text", 300);
  const link = clean(form, "link");
  const moments = Object.fromEntries(
    ["from", "until"].map((name) => {
      const typed = clean(form, name);
      const value = typed ? moment(typed) : "";
      if (value === undefined) problems[name] = "Enter a date and a time.";
      return [name, value ?? ""];
    }),
  ) as Record<"from" | "until", string>;
  if (shown && !words.en && !words.ar) problems["text-en"] = "Write the announcement first.";
  if (link && !safeLink(link)) problems.link = "Use a page of the website, such as /tools/, or an address that starts with https://";
  limit(problems, "link", link, 500);
  if (moments.from && moments.until && moments.from >= moments.until) problems.until = "The end must be after the start.";
  else if (shown && moments.until && Date.parse(moments.until) <= now) problems.until = "This moment has passed, so nobody would see the announcement.";
  return { value: { shown, notice: { ...words, tone: form.get("tone") === "warning" ? "warning" : "info", link, ...moments } }, problems };
}

export type Details = Pick<Site, "company" | "terms">;
export function readDetails(form: URLSearchParams): Read<Details> {
  const problems: Problems = {};
  const [name, email, phone] = [clean(form, "name"), clean(form, "email"), clean(form, "phone")];
  limit(problems, "name", name, 120);
  if (email && (email.length > 254 || !/^[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&.]+$/.test(email))) problems.email = "This is not a complete email address.";
  if (phone && !/^\+?[\d\s()-]{5,30}$/.test(phone)) problems.phone = "Use digits, spaces and a + at the start, such as +971 2 123 4567.";
  const details = bothLanguages(problems, form, "details", 3000);
  const terms = bothLanguages(problems, form, "terms", 60_000);
  return { value: { company: { name, email, phone, details }, terms }, problems };
}

/** Says in words what a new version changes. Empty means nothing. */
export function describe(before: Site, after: Site): string {
  const changed = (key: keyof Site) => JSON.stringify(before[key]) !== JSON.stringify(after[key]);
  const list = (slugs: string[]) => (slugs.length > 3 ? `${slugs.length} tools` : slugs.map(nameOf).join(", "));
  const [off, on] = [after.off.filter((slug) => !before.off.includes(slug)), before.off.filter((slug) => !after.off.includes(slug))];
  const parts = [
    off.length > 0 && `Switched off ${list(off)}`,
    on.length > 0 && `Switched on ${list(on)}`,
    changed("featured") && (after.featured.length > 0 ? `Featured ${list(after.featured)}` : "Featured no tools"),
    changed("order") && "Changed the order of tools",
    changed("notice") && (after.notice ? (before.notice ? "Changed the announcement" : "Published an announcement") : "Took the announcement down"),
    changed("company") && "Changed the contact details",
    changed("terms") && "Changed the terms",
  ].filter(Boolean);
  return parts.join(". ");
}
export const arranged = (site: Site) => arrange(tools, { ...emptySite, order: site.order });
