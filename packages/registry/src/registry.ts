import type { ManifestData, Studio } from "./manifest.ts";

export function typeMatches(pattern: string, type: string): boolean {
  if (pattern === "*/*") return true;
  return pattern.endsWith("/*") ? type.startsWith(pattern.slice(0, -1)) : pattern === type;
}

export interface Registry<T extends ManifestData> {
  all: readonly T[];
  bySlug(slug: string): T | undefined;
  byStudio(studio: Studio): T[];
  /** Tools that accept every one of the given types. */
  accepting(types: readonly string[]): T[];
  /** Tools that can take over any output of the given tool. */
  continuations(tool: { id?: string; outputTypes: readonly string[] }): T[];
}

export function createRegistry<T extends ManifestData>(tools: readonly T[]): Registry<T> {
  for (const key of ["id", "slug"] as const) {
    const seen = new Set<string>();
    for (const tool of tools) {
      if (seen.has(tool[key])) throw new Error(`Two tools share the ${key} "${tool[key]}"`);
      seen.add(tool[key]);
    }
  }
  const accepts = (tool: T, type: string) => tool.acceptedTypes.some((pattern) => typeMatches(pattern, type));
  return {
    all: tools,
    bySlug: (slug) => tools.find((tool) => tool.slug === slug),
    byStudio: (studio) => tools.filter((tool) => tool.studio === studio),
    accepting: (types) => (types.length === 0 ? [] : tools.filter((tool) => types.every((type) => accepts(tool, type)))),
    continuations: (from) =>
      tools.filter((tool) => tool.id !== from.id && from.outputTypes.some((type) => (type === "*/*" ? tool.acceptedTypes.includes(type) : accepts(tool, type)))),
  };
}
