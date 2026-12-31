export interface PageRange {
  /** From 1, as people count pages. Both ends are included. */
  from: number;
  to: number;
}

const mostRanges = 500;

/** Reads "1-3, 5, 8-". Also takes Arabic digits and commas. Returns undefined for anything else. */
export function readRanges(text: string, pageCount: number): PageRange[] | "outside" | undefined {
  const plain = text.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660)).replace(/[–—]/g, "-");
  const parts = plain.split(/[,،;]/).map((part) => part.trim());
  if (parts.length > mostRanges) return undefined;
  const ranges: PageRange[] = [];
  for (const part of parts) {
    const match = /^(\d{1,6})\s*(-\s*(\d{1,6})?)?$/.exec(part);
    if (!match) return undefined;
    const from = Number(match[1]);
    const to = match[3] !== undefined ? Number(match[3]) : match[2] !== undefined ? Math.max(from, pageCount) : from;
    if (from < 1 || to < from) return undefined;
    ranges.push({ from, to });
  }
  return ranges.some(({ to }) => to > pageCount) ? "outside" : ranges;
}
