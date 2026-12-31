import { cellText, TableError, type Cell } from "./table.ts";

export const encodings = ["utf-8", "utf-16le", "utf-16be", "windows-1256", "windows-1252"] as const;
export type Encoding = (typeof encodings)[number];
export const delimiters = [",", ";", "\t", "|"] as const;
export type Delimiter = (typeof delimiters)[number];

export function detectEncoding(bytes: Uint8Array): Encoding {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return "utf-16le";
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return "utf-16be";
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return "utf-8";
  } catch {
    // Letters of the Arabic code page come in runs. In western text, accented letters stand alone.
    let runs = 0;
    let singles = 0;
    for (let at = 0; at < bytes.length; at++) {
      if (bytes[at]! < 0xc0) continue;
      const start = at;
      while (at < bytes.length && bytes[at]! >= 0xc0) at++;
      if (at - start > 1) runs++;
      else singles++;
    }
    return runs > singles ? "windows-1256" : "windows-1252";
  }
}

export const decodeText = (bytes: Uint8Array, encoding: Encoding) => new TextDecoder(encoding).decode(bytes);

/** Picks the delimiter that splits the first lines into the most equal rows. */
export function detectDelimiter(text: string): Delimiter {
  let best: { delimiter: Delimiter; score: number } = { delimiter: ",", score: 0 };
  // The last line of the part may be cut off.
  const part = text.length > 20_000 ? text.slice(0, text.lastIndexOf("\n", 20_000) + 1 || 20_000) : text;
  for (const delimiter of delimiters) {
    const widths = parseCsv(part, delimiter).slice(0, 50).map((row) => row.length);
    const counts = new Map<number, number>();
    for (const width of widths) if (width > 1) counts.set(width, (counts.get(width) ?? 0) + 1);
    const agreeing = Math.max(0, ...counts.values());
    const score = agreeing / Math.max(1, widths.length);
    if (score > best.score + 0.001) best = { delimiter, score };
  }
  return best.delimiter;
}

/**
 * Reads delimited text as RFC 4180 describes it. Fields keep their spaces and are always text.
 * Quotes inside an unquoted field are ordinary characters, as in other readers.
 */
export function parseCsv(text: string, delimiter: string, maxCells = Infinity): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cells = 0;
  let at = 0;
  const { length } = text;
  let quoted = false;
  const endRow = () => {
    // An empty line holds no fields. A line with only "" holds one empty field.
    if (row.length > 1 || quoted || (row[0] ?? "") !== "") rows.push(row);
    row = [];
    quoted = false;
  };
  while (at < length) {
    let field: string;
    if (text[at] === '"') {
      field = "";
      quoted = true;
      at++;
      for (;;) {
        const quote = text.indexOf('"', at);
        if (quote === -1) {
          field += text.slice(at);
          at = length;
          break;
        }
        field += text.slice(at, quote);
        at = quote + 1;
        if (text[at] !== '"') break;
        field += '"';
        at++;
      }
      // Text after the closing quote belongs to the field.
      const end = endOfField(text, at, delimiter);
      field += text.slice(at, end);
      at = end;
    } else {
      const end = endOfField(text, at, delimiter);
      field = text.slice(at, end);
      at = end;
    }
    row.push(field);
    if (++cells > maxCells) throw new TableError("too-many-cells");
    if (at >= length) break;
    if (text[at] === delimiter) {
      at++;
      if (at >= length) row.push("");
      continue;
    }
    at += text[at] === "\r" && text[at + 1] === "\n" ? 2 : 1;
    endRow();
  }
  endRow();
  return rows;
}

function endOfField(text: string, from: number, delimiter: string): number {
  let at = from;
  for (; at < text.length; at++) {
    const character = text[at];
    if (character === delimiter || character === "\n" || character === "\r") break;
  }
  return at;
}

export interface CsvOptions {
  delimiter: Delimiter;
  /** Excel needs the mark to read Arabic and other scripts correctly. */
  byteOrderMark: boolean;
  /** Puts an apostrophe before text that a spreadsheet would run as a formula. */
  protectFormulas: boolean;
}

/** Text that spreadsheet programs treat as a formula. Phone numbers and negative numbers are not. */
export const looksLikeFormula = (cell: Cell | undefined) => typeof cell === "string" && /^([=@\t\r]|[+-](?![\d.\s]*$))/.test(cell);

export function writeCsv(rows: readonly (readonly Cell[])[], { delimiter, byteOrderMark, protectFormulas }: CsvOptions): string {
  const mustQuote = new RegExp(`["\\r\\n${delimiter === "|" ? "\\|" : delimiter}]|^\\s|\\s$`);
  const field = (cell: Cell) => {
    const text = protectFormulas && looksLikeFormula(cell) ? `'${cellText(cell)}` : cellText(cell);
    return mustQuote.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const lines = rows.map((row) => {
    const line = row.map(field).join(delimiter);
    // A row with one empty field would otherwise vanish as an empty line.
    return line === "" ? '""' : line;
  });
  return `${byteOrderMark ? "\ufeff" : ""}${lines.join("\r\n")}${lines.length > 0 ? "\r\n" : ""}`;
}
