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

/** Returns the extension with its dot, or nothing for names such as `README` and `.env`. */
export function extensionOf(fileName: string): string {
  const name = fileName.split(/[\\/]/).at(-1) ?? "";
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1 ? `.${safeName(name.slice(dot + 1))}` : "";
}

/** Makes a path inside an archive safe. Returns undefined when it tries to leave its folder. */
export function safePath(path: string): string | undefined {
  const parts = path.replaceAll("\\", "/").split("/");
  if (parts[0] === "" || /^[a-z]:$/i.test(parts[0]!) || parts.includes("..")) return undefined;
  const kept = parts.filter((part) => part !== "" && part !== ".");
  return kept.length === 0 ? undefined : kept.map(safePart).join("/");
}

/** Keeps the leading dot of names such as `.htaccess`, which archives hold on purpose. */
const safePart = (part: string) => (/^\.[^.\s]/.test(part) ? `.${safeName(part.slice(1))}` : safeName(part));

export function unknownTokens(pattern: string, known: readonly string[]): string[] {
  return [...pattern.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]!).filter((token) => !known.includes(token));
}

export function applyPattern(pattern: string, values: Readonly<Record<string, string | number>>): string {
  return safeName(pattern.replace(/\{(\w+)\}/g, (whole, token: string) => (Object.hasOwn(values, token) ? String(values[token]) : whole)));
}

const sameName = (name: string) => name.normalize("NFC").toLowerCase();

/**
 * Keeps the first use of a name and numbers the rest. Names that differ only in letter case count as
 * equal, because Windows and macOS would overwrite one with the other.
 */
export function uniqueNames(names: readonly string[], numbered = (name: string, number: number) => `${name}-${number}`): string[] {
  const wanted = new Set(names.map(sameName));
  const used = new Set<string>();
  // Remembers where counting stopped, so thousands of equal names stay fast.
  const next = new Map<string, number>();
  return names.map((name) => {
    let candidate = name;
    let number = next.get(sameName(name)) ?? 2;
    while (used.has(sameName(candidate)) || (candidate !== name && wanted.has(sameName(candidate)))) candidate = numbered(name, number++);
    next.set(sameName(name), number);
    used.add(sameName(candidate));
    return candidate;
  });
}

/** Puts the number before the extension: `photo-2.jpg`. */
export function uniqueFileNames(paths: readonly string[]): string[] {
  return uniqueNames(paths, (path, number) => {
    const extension = extensionOf(path);
    return `${path.slice(0, path.length - extension.length)}-${number}${extension}`;
  });
}
