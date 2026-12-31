/** Finished HTML. Only `html` makes it, and `html` escapes every text that is put in. */
export class Html {
  readonly code: string;
  constructor(code: string) {
    this.code = code;
  }
}
type Part = Html | string | number | false | null | undefined | readonly Part[];

const codes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function write(part: Part): string {
  if (part instanceof Html) return part.code;
  if (Array.isArray(part)) return part.map(write).join("");
  if (part === false || part === null || part === undefined) return "";
  return String(part).replace(/[&<>"']/g, (character) => codes[character]!);
}
export const html = (texts: TemplateStringsArray, ...parts: Part[]) => new Html(texts.reduce((code, text, index) => code + write(parts[index - 1]) + text));
