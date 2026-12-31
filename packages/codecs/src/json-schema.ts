import { dereference, Validator, type OutputUnit, type SchemaDraft } from "@cfworker/json-schema";
import { findNode, scalarText, toValue, writeJson, type JsonNode } from "./json.ts";

export const drafts = ["2020-12", "2019-09", "7", "4"] as const satisfies SchemaDraft[];
export type Draft = (typeof drafts)[number];

export type SchemaProblem = "not-schema" | "draft" | "remote";
export class SchemaError extends Error {
  readonly code: SchemaProblem;
  constructor(code: SchemaProblem) {
    super(code);
    this.code = code;
  }
}

export interface Violation {
  /** JSON Pointer to the value in the checked file. */
  pointer: string;
  /** The rule that is broken, such as `type` or `required`. A key that must not exist breaks `additional`. */
  rule: string;
  /** What the schema asks for, or the name of the missing or surplus key. */
  expected: string;
  /** Position in the checked file. */
  at: number;
}

const member = (node: JsonNode | undefined, name: string) => (node?.kind === "object" ? node.members.findLast(({ key }) => key === name)?.value : undefined);

/** The version named in the file, or undefined when it names one that cannot be checked. */
export function draftOf(schema: JsonNode): Draft | undefined {
  const named = member(schema, "$schema");
  if (named?.kind !== "string") return "2020-12";
  const [, year, old] = /^https?:\/\/json-schema\.org\/(?:draft\/(2020-12|2019-09)|draft-0([4-7]))\/schema#?$/.exec(named.value) ?? [];
  // Draft 6 differs from draft 7 only in rules that draft 7 added.
  return (year as Draft | undefined) ?? (old === "4" ? "4" : old === "6" || old === "7" ? "7" : undefined);
}

/** A schema says so itself, or has the usual shape of one. */
export const looksLikeSchema = (node: JsonNode) => member(node, "$schema")?.kind === "string" && node.kind === "object" && ["type", "properties", "$defs", "definitions", "$ref", "allOf", "anyOf", "oneOf", "items"].some((key) => member(node, key));

const short = (node: JsonNode | undefined): string => {
  if (!node) return "";
  if (node.kind === "array" && node.items.every((item) => item.kind !== "object" && item.kind !== "array")) return node.items.slice(0, 20).map((item) => scalarText(item as never, false)).join(", ");
  const text = node.kind === "object" || node.kind === "array" ? writeJson(node, { indent: "", sortKeys: false }) : scalarText(node, false);
  return text.length > 120 ? `${text.slice(0, 119)}…` : text;
};

export type Check = (document: JsonNode, most: number) => { count: number; violations: Violation[] };

/** Prepares a schema. References must stay inside the file, because nothing is ever fetched. */
export function openSchema(schema: JsonNode, wanted?: Draft): Check {
  if (schema.kind !== "object" && schema.kind !== "boolean") throw new SchemaError("not-schema");
  const draft = wanted ?? draftOf(schema);
  if (!draft) throw new SchemaError("draft");
  const value = toValue(schema) as Record<string, unknown> | boolean;
  let lookup: Record<string, unknown>;
  try {
    // Checks a copy, because the library marks the schema that it reads.
    lookup = dereference(structuredClone(value) as never);
  } catch {
    throw new SchemaError("not-schema");
  }
  for (const part of Object.values(lookup)) {
    const { __absolute_ref__: reference, __absolute_dynamic_ref__: dynamic } = (typeof part === "object" && part !== null ? part : {}) as Record<string, string | undefined>;
    for (const address of [reference, dynamic]) if (address !== undefined && !(address in lookup) && !(address.replace(/#$/, "") in lookup)) throw new SchemaError("remote");
  }
  const validator = new Validator(value as never, draft, false);

  return (document, most) => {
    let errors: OutputUnit[];
    try {
      errors = validator.validate(toValue(document)).errors;
    } catch {
      // A pattern that is not one, or a schema that refers to itself without end.
      throw new SchemaError("not-schema");
    }
    const violations = broken(errors).map((error) => describe(error, schema, document));
    const seen = new Set<string>();
    const unique = violations.filter(({ pointer, rule, expected }) => {
      const key = JSON.stringify([pointer, rule, expected]);
      return !seen.has(key) && seen.add(key);
    });
    return { count: unique.length, violations: unique.sort((a, b) => a.at - b.at).slice(0, most) };
  };
}

const applicators = new Set(["properties", "patternProperties", "items", "prefixItems", "additionalItems", "additionalProperties", "unevaluatedProperties", "unevaluatedItems", "$ref", "$dynamicRef", "$recursiveRef", "allOf", "if", "then", "else", "dependentSchemas", "dependencies", "propertyNames"]);
const choices = new Set(["anyOf", "oneOf", "not", "contains"]);

/** Leaves out what only repeats another error: the parents of a broken rule, and the branches of a choice. */
function broken(errors: readonly OutputUnit[]): OutputUnit[] {
  const chosen = errors.filter(({ keyword }) => choices.has(keyword)).map(({ keywordLocation }) => `${keywordLocation}/`);
  const outside = errors.filter(({ keywordLocation }) => !chosen.some((start) => keywordLocation.startsWith(start)));
  const leaves = outside.filter(({ keyword }) => !applicators.has(keyword));
  return leaves.length > 0 ? leaves : outside;
}

const unescaped = (fragment: string) => {
  const pointer = fragment.replace(/^#/, "");
  try {
    return decodeURIComponent(pointer);
  } catch {
    return pointer;
  }
};

function describe({ keyword, keywordLocation, instanceLocation, error }: OutputUnit, schema: JsonNode, document: JsonNode): Violation {
  const pointer = instanceLocation.replace(/^#/, "");
  const node = findNode(document, pointer) ?? findNode(document, unescaped(instanceLocation)) ?? document;
  // The message names the missing key. The schema's own value lists all of them.
  const quoted = /"((?:[^"\\]|\\.)*)"/.exec(error)?.[1] ?? "";
  if (keyword === "required") return { pointer, rule: keyword, expected: quoted, at: node.at };
  if (keyword === "false") return { pointer, rule: "additional", expected: "", at: node.at };
  return { pointer, rule: keyword, expected: short(ruleAt(schema, keywordLocation)), at: node.at };
}

/** Follows references on the way, because a location goes through them. */
function ruleAt(schema: JsonNode, location: string): JsonNode | undefined {
  let node: JsonNode | undefined = schema;
  for (const step of location.replace(/^#/, "").split("/").slice(1)) {
    const next: JsonNode | undefined = node && findNode(node, `/${step}`);
    node = step === "$ref" && next?.kind === "string" && next.value.startsWith("#") ? findNode(schema, unescaped(next.value)) : next;
  }
  return node;
}
