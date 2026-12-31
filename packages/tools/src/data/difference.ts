import { pointerOf, sameNumber, scalarText, writeJson, type JsonNode } from "@ddotskit/codecs/json";
import type { Difference, DiffRule } from "./task.ts";

const textOf = (node: JsonNode) => (node.kind === "object" || node.kind === "array" ? writeJson(node, { indent: "", sortKeys: false }) : scalarText(node, false));
/** The last of several equal keys counts, as in every other reader. */
const membersOf = (node: Extract<JsonNode, { kind: "object" }>) => new Map(node.members.map(({ key, value }) => [key, value]));

/** Lists every place where two documents differ. The order of keys never matters. */
export function differences(first: JsonNode, second: JsonNode, { key }: DiffRule): Difference[] {
  const found: Difference[] = [];
  const add = (kind: Difference["kind"], path: string, from?: JsonNode, to?: JsonNode) =>
    found.push({ kind, path, fromType: from?.kind ?? "", toType: to?.kind ?? "", from: from ? textOf(from) : "", to: to ? textOf(to) : "" });

  const pairs = (from: Map<string, JsonNode>, to: Map<string, JsonNode>, step: (name: string) => string) => {
    for (const [name, node] of from) {
      const other = to.get(name);
      if (other) visit(node, other, step(name));
      else add("onlyFirst", step(name), node);
    }
    for (const [name, node] of to) if (!from.has(name)) add("onlySecond", step(name), undefined, node);
  };

  function visit(from: JsonNode, to: JsonNode, path: string): void {
    if (from.kind !== to.kind) add("type", path, from, to);
    else if (from.kind === "object" && to.kind === "object") pairs(membersOf(from), membersOf(to), (name) => path + pointerOf([name]));
    else if (from.kind === "array" && to.kind === "array") {
      const named = key === null ? undefined : [byKey(from.items, key), byKey(to.items, key)];
      // Lists without a unique key on every item can only be compared by position.
      if (named?.[0] && named[1]) pairs(named[0], named[1], (name) => `${path}/[${key}=${name}]`);
      else pairs(byPosition(from.items), byPosition(to.items), (at) => `${path}/${at}`);
    } else if (from.kind === "number" && to.kind === "number" ? !sameNumber(from.raw, to.raw) : textOf(from) !== textOf(to)) add("changed", path, from, to);
  }
  visit(first, second, "");
  return found;
}

const byPosition = (items: readonly JsonNode[]) => new Map(items.map((item, at) => [String(at), item]));

function byKey(items: readonly JsonNode[], key: string): Map<string, JsonNode> | undefined {
  const named = new Map<string, JsonNode>();
  for (const item of items) {
    const value = item.kind === "object" ? membersOf(item).get(key) : undefined;
    if (!value || value.kind === "object" || value.kind === "array") return undefined;
    // Quotes keep the text "1" apart from the number 1.
    named.set(scalarText(value, true), item);
  }
  return named.size === items.length ? named : undefined;
}
