import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";
import { fileLimits, filesManifest, pathOf } from "./shared.ts";

/** Each algorithm with the number of characters in its checksums. */
export const checksumLengths = { "SHA-256": 64, "SHA-512": 128, "SHA-384": 96, "SHA-1": 40 } as const;
export const checksumKinds = Object.keys(checksumLengths) as Checksum[];
export type Checksum = keyof typeof checksumLengths;

const settingsSchema = z.strictObject({ algorithm: z.enum(["SHA-256", "SHA-512", "SHA-384", "SHA-1"]) });
export type ChecksumSettings = z.infer<typeof settingsSchema>;

export interface Expected {
  hash: string;
  /** Lists of checksums name the file next to each one. */
  name?: string;
}

/** Finds checksums in pasted text: one alone, one after its label, or a whole list with file names. */
export function readExpected(text: string): Expected[] {
  const lengths = Object.values(checksumLengths) as number[];
  return text.split(/\r?\n/).flatMap((line): Expected[] => {
    const match = /(?<![0-9a-z])[0-9a-f]{40,128}(?![0-9a-z])/i.exec(line);
    if (!match || !lengths.includes(match[0].length)) return [];
    const after = /^\s+\*?(\S.*?)\s*$/.exec(line.slice(match.index + match[0].length))?.[1];
    // Some systems write "SHA256 (name) = checksum" instead.
    const before = /\((.+)\)\s*=\s*$/.exec(line.slice(0, match.index))?.[1];
    const name = after ?? before;
    return [{ hash: match[0].toLowerCase(), ...(name && { name }) }];
  });
}

export const checksumOf = ({ hash }: Expected): Checksum => checksumKinds.find((kind) => checksumLengths[kind] === hash.length)!;

const lastPart = (path: string) => path.split(/[\\/]/).at(-1)!;

/** Undefined when the list says nothing about this file. */
export function agrees(expected: readonly Expected[], { path, fingerprint }: { path: string; fingerprint: string }): boolean | undefined {
  const named = expected.filter(({ name }) => name !== undefined && lastPart(name) === lastPart(path));
  if (named.length > 0) return named.some(({ hash }) => hash === fingerprint);
  if (expected.some(({ hash }) => hash === fingerprint)) return true;
  return expected.some(({ name }) => name === undefined) ? false : undefined;
}

export const checksumLines = (files: readonly { path: string; fingerprint: string }[]) => files.map((file) => `${file.fingerprint}  ${pathOf(file)}\n`).join("");

export const checksumTool = defineTool<ChecksumSettings>({
  ...filesManifest,
  // The browser can only check a file that is wholly in memory.
  limits: { ...fileLimits, maxBytesPerFile: 200_000_000 },
  id: "F05",
  slug: "file-checksums",
  outputTypes: ["text/plain"],
  capabilities: ["batch", "preview", "undo"],
  inspection: "content",
  settingsSchema,
  defaults: { algorithm: "SHA-256" },
  inspectOptions: ({ algorithm }) => ({ checksum: algorithm }),
  plan(sources, { algorithm }) {
    const files = sources.map(({ path, fingerprint }) => ({ path, fingerprint: fingerprint! }));
    if (files.length === 0) return { outputs: [] };
    const text = checksumLines(files);
    return { outputs: [{ id: text, sourceId: sources[0]!.id, name: `${algorithm.replace("-", "")}SUMS.txt`, type: "text/plain", task: { kind: "text", text, type: "text/plain" } }] };
  },
});
