export interface TextRule {
  ignoreCase: boolean;
  ignoreSpaces: boolean;
}
/** Part of a line. `changed` parts are the ones that differ from the line opposite. */
export interface LinePart {
  text: string;
  changed: boolean;
}
export type LineChange =
  | { kind: "same"; first: number; second: number; text: string }
  | { kind: "removed"; first: number; parts: LinePart[] }
  | { kind: "added"; second: number; parts: LinePart[] };

/** How many steps the search may take before it calls the rest of the text different. */
const mostSteps = 4_000_000;

export const linesOf = (text: string) => (text === "" ? [] : text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n"));

/** Compares two texts line by line. Line numbers count from 1. */
export function compareTexts(first: string, second: string, { ignoreCase, ignoreSpaces }: TextRule): LineChange[] {
  const [before, after] = [linesOf(first), linesOf(second)];
  const plain = (line: string) => {
    const spaced = ignoreSpaces ? line.trim().replace(/\s+/g, " ") : line;
    return ignoreCase ? spaced.toLowerCase() : spaced;
  };
  const changes: LineChange[] = [];
  const pairs = matches(before.map(plain), after.map(plain));
  let [a, b] = [0, 0];
  for (const [nextA, nextB] of [...pairs, [before.length, after.length] as const]) {
    const [removed, added] = [before.slice(a, nextA), after.slice(b, nextB)];
    // Lines at the same place in a changed block usually belong together, so their words are compared.
    const details = removed.map((line, at) => (at < added.length ? compareWords(line, added[at]!, plain) : undefined));
    removed.forEach((text, at) => changes.push({ kind: "removed", first: a + at + 1, parts: details[at]?.[0] ?? [{ text, changed: true }] }));
    added.forEach((text, at) => changes.push({ kind: "added", second: b + at + 1, parts: details[at]?.[1] ?? [{ text, changed: true }] }));
    if (nextA < before.length && nextB < after.length) changes.push({ kind: "same", first: nextA + 1, second: nextB + 1, text: after[nextB]! });
    [a, b] = [nextA + 1, nextB + 1];
  }
  return changes;
}

/** Undefined when the lines have so little in common that marking words would only confuse. */
function compareWords(before: string, after: string, plain: (text: string) => string): [LinePart[], LinePart[]] | undefined {
  const words = (line: string) => line.match(/[\p{L}\p{M}\p{N}_]+|\s+|[^\p{L}\p{M}\p{N}_\s]/gu) ?? [];
  const [first, second] = [words(before), words(after)];
  const pairs = matches(first.map((word) => plain(word) || " "), second.map((word) => plain(word) || " "));
  const shared = pairs.reduce((sum, [at]) => sum + first[at]!.trim().length, 0);
  if (shared * 3 < Math.min(before.trim().length, after.trim().length)) return undefined;
  const mark = (list: string[], same: Set<number>) => {
    const parts: LinePart[] = [];
    list.forEach((text, at) => {
      const changed = !same.has(at);
      const last = parts.at(-1);
      if (last?.changed === changed) last.text += text;
      else parts.push({ text, changed });
    });
    return parts;
  };
  return [mark(first, new Set(pairs.map(([at]) => at))), mark(second, new Set(pairs.map(([, at]) => at)))];
}

/** The longest run of equal items in the same order, found with the method of Myers. */
function matches(first: readonly string[], second: readonly string[]): [number, number][] {
  let start = 0;
  while (start < first.length && start < second.length && first[start] === second[start]) start++;
  let [endA, endB] = [first.length, second.length];
  while (endA > start && endB > start && first[endA - 1] === second[endB - 1]) [endA, endB] = [endA - 1, endB - 1];
  const head = Array.from({ length: start }, (_, at): [number, number] => [at, at]);
  const tail = Array.from({ length: first.length - endA }, (_, at): [number, number] => [endA + at, endB + at]);
  return [...head, ...middle(first.slice(start, endA), second.slice(start, endB)).map(([a, b]): [number, number] => [a + start, b + start]), ...tail];
}

function middle(first: readonly string[], second: readonly string[]): [number, number][] {
  const [n, m] = [first.length, second.length];
  if (n === 0 || m === 0) return [];
  const reach = n + m;
  const furthest = new Int32Array(2 * reach + 2);
  const trail: Int32Array[] = [];
  let steps = 0;
  for (let d = 0; d <= reach; d++) {
    trail.push(furthest.slice(reach - d, reach + d + 2));
    steps += d + 1;
    if (steps > mostSteps) return [];
    for (let k = -d; k <= d; k += 2) {
      const down = k === -d || (k !== d && furthest[reach + k - 1]! < furthest[reach + k + 1]!);
      let a = down ? furthest[reach + k + 1]! : furthest[reach + k - 1]! + 1;
      let b = a - k;
      while (a < n && b < m && first[a] === second[b]) [a, b] = [a + 1, b + 1];
      furthest[reach + k] = a;
      if (a >= n && b >= m) return walkBack(trail, n, m);
    }
  }
  return [];
}

function walkBack(trail: Int32Array[], n: number, m: number): [number, number][] {
  const pairs: [number, number][] = [];
  let [a, b] = [n, m];
  for (let d = trail.length - 1; d >= 0; d--) {
    const own = trail[d]!;
    const at = (k: number) => own[k + d]!;
    const k = a - b;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const from = d === 0 ? 0 : down ? k + 1 : k - 1;
    const [startA, startB] = d === 0 ? [0, 0] : [at(from), at(from) - from];
    while (a > startA && b > startB && (d === 0 || a > (down ? startA : startA + 1))) {
      [a, b] = [a - 1, b - 1];
      pairs.push([a, b]);
    }
    [a, b] = [startA, startB];
  }
  return pairs.reverse();
}
