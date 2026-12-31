// What the website needs to know about pages. The PDF library stays out of here, because it is large.

/** Width and height in points. */
export const paperSizes = { a4: [595.28, 841.89], letter: [612, 792] } as const;

export const numberPlaces = ["nw", "n", "ne", "sw", "s", "se"] as const;
export interface PageNumbers {
  place: (typeof numberPlaces)[number];
  /** "1", "1 / 10" or "- 1 -". */
  style: "plain" | "total" | "dashes";
  /** Height of the digits in points. */
  size: number;
  /** The page that gets the first number, counted from 1. Earlier pages stay as they are. */
  firstPage: number;
  /** The number on that page. */
  start: number;
}

/** The text for one page, or nothing for a page before the first number. */
export function pageNumberText(page: number, pageCount: number, { style, firstPage, start }: Pick<PageNumbers, "style" | "firstPage" | "start">): string | undefined {
  if (page + 1 < firstPage) return undefined;
  const number = page + 1 - firstPage + start;
  return style === "plain" ? String(number) : style === "dashes" ? `- ${number} -` : `${number} / ${pageCount - firstPage + start}`;
}
