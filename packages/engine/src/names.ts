export const nameTokens = ["base", "width", "height", "format", "index"] as const;
export type NameToken = (typeof nameTokens)[number];

const longestName = 120;
// Windows refuses these whatever their extension is.
const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** Makes text safe as one file name on Windows, macOS, Linux and inside a ZIP. */
export function safeName(text: string): string {
  const cleaned = text
    .normalize("NFC")
    // Control characters and direction overrides can disguise a file's real extension.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[<>:"/\\|?*]/g, "-")
    .replace(/^[\s.]+|[\s.]+$/g, "");
  const short = Array.from(cleaned).slice(0, longestName).join("").trimEnd();
  if (short === "") return "file";
  return reserved.test(short) ? `${short}-file` : short;
}

export function baseName(fileName: string): string {
  const name = fileName.split(/[\\/]/).at(-1) ?? "";
  const dot = name.lastIndexOf(".");
  return safeName(dot > 0 ? name.slice(0, dot) : name);
}

export function unknownTokens(pattern: string): string[] {
  return [...pattern.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]!).filter((token) => !nameTokens.includes(token as NameToken));
}

export function applyPattern(pattern: string, values: Readonly<Record<NameToken, string | number>>): string {
  return safeName(pattern.replace(/\{(\w+)\}/g, (whole, token: string) => (Object.hasOwn(values, token) ? String(values[token as NameToken]) : whole)));
}

/**
 * Keeps the first use of a name and numbers the rest. Names that differ only in letter case count as
 * equal, because Windows and macOS would overwrite one with the other.
 */
export function uniqueNames(names: readonly string[]): string[] {
  const key = (name: string) => name.toLowerCase();
  const wanted = new Set(names.map(key));
  const used = new Set<string>();
  return names.map((name) => {
    let candidate = name;
    for (let number = 2; used.has(key(candidate)) || (candidate !== name && wanted.has(key(candidate))); number++) {
      candidate = `${name}-${number}`;
    }
    used.add(key(candidate));
    return candidate;
  });
}
