import { describe, expect, it } from "vitest";
import { arrange, emptySite, hasLegal, isShowing, readSite, safeLink } from "./index.ts";

const notice = { tone: "warning", en: "Hello", ar: "مرحبا", link: "/tools/", from: "", until: "" } as const;

describe("site settings", () => {
  it("reads anything without failing", () => {
    for (const input of [undefined, null, 1, "x", [], {}, { off: "all", order: [1, null], notice: 5, company: [], terms: null }]) expect(readSite(input)).toEqual(emptySite);
  });
  it("keeps valid settings as they are", () => {
    const site = { ...emptySite, revision: 3, off: ["a"], featured: ["b"], order: ["b", "a"], notice, terms: { en: "x", ar: "y" } };
    expect(readSite(JSON.parse(JSON.stringify(site)))).toEqual(site);
  });
  it("drops a notice that lacks a language, and links that could run code or mislead", () => {
    expect(readSite({ notice: { ...notice, ar: "" } }).notice).toBeNull();
    for (const link of ["javascript:alert(1)", "http://example.com", "//example.com", "/\\example.com", "data:text/html,x", " /tools/"]) expect(safeLink(link), link).toBe("");
    for (const link of ["/", "/tools/", "https://example.com/a?b=c#d"]) expect(safeLink(link)).toBe(link);
  });
  it("hides tools that are off, and puts new tools after the ordered ones", () => {
    const cards = ["a", "b", "c", "d"].map((slug) => ({ slug }));
    const slugs = (site: Partial<typeof emptySite>) => arrange(cards, { ...emptySite, ...site }).map(({ slug }) => slug).join("");
    expect(slugs({})).toBe("abcd");
    expect(slugs({ off: ["b", "gone"], order: ["d", "gone", "a"] })).toBe("dac");
  });
  it("shows a notice only between its times", () => {
    const at = (from: string, until: string) => isShowing({ ...notice, from, until }, Date.parse("2027-01-10T00:00:00Z"));
    expect([at("", ""), at("2027-01-09T00:00:00Z", "2027-01-11T00:00:00Z"), at("2027-01-11T00:00:00Z", ""), at("", "2027-01-10T00:00:00Z")]).toEqual([true, true, false, false]);
  });
  it("offers the legal page only when it has content", () => {
    expect(hasLegal(emptySite)).toBe(false);
    expect(hasLegal({ ...emptySite, terms: { en: "x", ar: "y" } })).toBe(true);
  });
});
