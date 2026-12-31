/**
 * Reads JSON into nodes that remember where they stand. `JSON.parse` would lose the digits of long
 * numbers, move keys that look like numbers to the front, hide repeated keys and give no line number.
 */
export type JsonNode = { at: number } & (
  | { kind: "object"; members: { key: string; at: number; value: JsonNode }[] }
  | { kind: "array"; items: JsonNode[] }
  | { kind: "string"; value: string }
  /** The digits exactly as written. */
  | { kind: "number"; raw: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "null" }
);
export type JsonKind = JsonNode["kind"];

export const jsonProblems = [
  "empty",
  "encoding",
  "end",
  "value",
  "single-quotes",
  "unquoted",
  "missing-comma",
  "missing-colon",
  "trailing-comma",
  "comment",
  "number",
  "escape",
  "line-break",
  "extra",
  "too-deep",
] as const;
export type JsonProblem = (typeof jsonProblems)[number];

export class JsonError extends Error {
  readonly code: JsonProblem;
  readonly at: number;
  constructor(code: JsonProblem, at: number) {
    super(code);
    this.code = code;
    this.at = at;
  }
}

/** Deep enough for any real file, and safe for the stack of every browser. */
const maxDepth = 500;

const space = /[ \t\r\n]*/y;
const relaxedSpace = /(?:[ \t\r\n]|\/\/[^\r\n]*|\/\*[^]*?\*\/)*/y;
// eslint-disable-next-line no-control-regex -- JSON does not allow them inside text
const plainText = /[^"\\\u0000-\u001f]*/y;
const number = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const word = /[\p{L}\p{N}_$.+-]+/uy;
const escapes: Record<string, string> = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };

export interface ParseOptions {
  /** Accepts comments and a comma after the last item, as many settings files have them. */
  relaxed?: boolean;
}

export function parseJson(text: string, { relaxed = false }: ParseOptions = {}): JsonNode {
  let at = text.startsWith("\ufeff") ? 1 : 0;
  const fail = (code: JsonProblem, where = at): never => {
    throw new JsonError(code, where);
  };
  const take = (pattern: RegExp): string => {
    pattern.lastIndex = at;
    const found = pattern.exec(text)?.[0] ?? "";
    at += found.length;
    return found;
  };
  const skip = () => {
    take(relaxed ? relaxedSpace : space);
    if (text[at] === "/" && (text[at + 1] === "/" || text[at + 1] === "*")) fail(relaxed ? "end" : "comment");
  };

  function readString(): string {
    const start = at++;
    let value = "";
    for (;;) {
      value += take(plainText);
      const character = text[at];
      if (character === '"') {
        at++;
        return value;
      }
      if (character === undefined) return fail("end", start);
      if (character !== "\\") return fail("line-break");
      const code = text[at + 1];
      if (code === "u") {
        const digits = text.slice(at + 2, at + 6);
        if (!/^[0-9a-f]{4}$/i.test(digits)) fail("escape");
        value += String.fromCharCode(parseInt(digits, 16));
        at += 6;
      } else {
        const meaning = escapes[code ?? ""] ?? fail("escape");
        value += meaning;
        at += 2;
      }
    }
  }

  function readWord(start: number): JsonNode {
    const found = take(word);
    if (found === "true" || found === "false") return { kind: "boolean", value: found === "true", at: start };
    if (found === "null") return { kind: "null", at: start };
    return fail(/^[-+.\d]/.test(found) ? "number" : found === "" ? "value" : "unquoted", start);
  }

  function read(depth: number): JsonNode {
    if (depth > maxDepth) fail("too-deep");
    const start = at;
    switch (text[at]) {
      case undefined:
        return fail("end");
      case "{":
        return { kind: "object", members: readList("}", () => readMember(depth)), at: start };
      case "[":
        return { kind: "array", items: readList("]", () => read(depth + 1)), at: start };
      case '"':
        return { kind: "string", value: readString(), at: start };
      case "'":
      case "“":
      case "”":
        return fail("single-quotes");
    }
    const raw = take(number);
    if (raw === "" || /[\p{L}\p{N}_.+-]/u.test(text[at] ?? "")) {
      at = start;
      return readWord(start);
    }
    return { kind: "number", raw, at: start };
  }

  function readMember(depth: number) {
    const start = at;
    const character = text[at];
    if (character !== '"') {
      if (character === undefined) fail("end");
      fail(character === "'" || character === "“" || character === "”" ? "single-quotes" : /[\p{L}\p{N}_$-]/u.test(character!) ? "unquoted" : "value");
    }
    const key = readString();
    skip();
    if (text[at] !== ":") fail(at >= text.length ? "end" : "missing-colon");
    at++;
    skip();
    return { key, at: start, value: read(depth + 1) };
  }

  function readList<Item>(end: "}" | "]", readItem: () => Item): Item[] {
    const items: Item[] = [];
    at++;
    skip();
    if (text[at] === end) {
      at++;
      return items;
    }
    for (;;) {
      items.push(readItem());
      skip();
      if (text[at] === end) break;
      if (text[at] !== ",") fail(at >= text.length ? "end" : text[at] === "}" || text[at] === "]" ? "value" : "missing-comma");
      const comma = at++;
      skip();
      if (text[at] === end) {
        if (!relaxed) fail("trailing-comma", comma);
        break;
      }
    }
    at++;
    return items;
  }

  skip();
  if (at >= text.length) fail("empty");
  const root = read(0);
  skip();
  if (at < text.length) fail("extra");
  return root;
}

/** Counts from 1, as editors do. A column counts characters, not bytes. */
export function placeOf(text: string, at: number): { line: number; column: number } {
  let line = 1;
  let start = text.startsWith("\ufeff") ? 1 : 0;
  for (let next = text.indexOf("\n", start); next !== -1 && next < at; next = text.indexOf("\n", start)) {
    line++;
    start = next + 1;
  }
  return { line, column: [...text.slice(start, at)].length + 1 };
}

export interface FormatOptions {
  /** Empty for one line without spaces. */
  indent: "" | "  " | "    " | "\t";
  sortKeys: boolean;
}

const byKey = (first: { key: string }, second: { key: string }) => (first.key < second.key ? -1 : first.key > second.key ? 1 : 0);

export function writeJson(root: JsonNode, { indent, sortKeys }: FormatOptions): string {
  const parts: string[] = [];
  const colon = indent ? ": " : ":";
  const list = <Item>(items: readonly Item[], [open, close]: [string, string], depth: number, write: (item: Item) => void) => {
    if (items.length === 0) {
      parts.push(open, close);
      return;
    }
    const lead = indent && `\n${indent.repeat(depth + 1)}`;
    items.forEach((item, at) => {
      parts.push(at === 0 ? open : ",", lead);
      write(item);
    });
    parts.push(indent && `\n${indent.repeat(depth)}`, close);
  };
  const write = (node: JsonNode, depth: number): void => {
    switch (node.kind) {
      case "object":
        // Sorting keeps the order of repeated keys, so their meaning does not change.
        list(sortKeys ? [...node.members].sort(byKey) : node.members, ["{", "}"], depth, ({ key, value }) => {
          parts.push(JSON.stringify(key), colon);
          write(value, depth + 1);
        });
        break;
      case "array":
        list(node.items, ["[", "]"], depth, (item) => write(item, depth + 1));
        break;
      default:
        parts.push(scalarText(node, true));
    }
  };
  write(root, 0);
  if (indent) parts.push("\n");
  return parts.join("");
}

/** A single value as text. Text keeps its quotes only when asked. */
export function scalarText(node: Exclude<JsonNode, { kind: "object" | "array" }>, quoted: boolean): string {
  switch (node.kind) {
    case "string":
      return quoted ? JSON.stringify(node.value) : node.value;
    case "number":
      return node.raw;
    case "boolean":
      return String(node.value);
    case "null":
      return "null";
  }
}

/** Ordinary values, for code that does not need exact digits. */
export function toValue(node: JsonNode): unknown {
  switch (node.kind) {
    case "object": {
      const value: Record<string, unknown> = {};
      // A plain assignment would treat a key named __proto__ as something else.
      for (const { key, value: own } of node.members) Object.defineProperty(value, key, { value: toValue(own), enumerable: true, configurable: true, writable: true });
      return value;
    }
    case "array":
      return node.items.map(toValue);
    case "number":
      return Number(node.raw);
    case "null":
      return null;
    default:
      return node.value;
  }
}

/** The same number, however it is written: 1, 1.0 and 1e0 are equal, and no digit is rounded away. */
export function sameNumber(first: string, second: string): boolean {
  return first === second || exactNumber(first) === exactNumber(second);
}
function exactNumber(raw: string): string {
  const [, sign, whole, part = "", power = "0"] = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw)!;
  const digits = `${whole}${part}`.replace(/^0+/, "");
  const short = digits.replace(/0+$/, "");
  return short === "" ? "0" : `${sign}${short}e${BigInt(power) - BigInt(part.length) + BigInt(digits.length - short.length)}`;
}

/** Steps from the root to one value. */
export type JsonPath = readonly (string | number)[];
/** RFC 6901. The empty text is the whole document. */
export const pointerOf = (path: JsonPath) => path.map((step) => `/${String(step).replaceAll("~", "~0").replaceAll("/", "~1")}`).join("");

export function findNode(root: JsonNode, pointer: string): JsonNode | undefined {
  let node: JsonNode | undefined = root;
  for (const part of pointer.split("/").slice(1)) {
    const step = part.replaceAll("~1", "/").replaceAll("~0", "~");
    // The last of several equal keys counts, as in every other reader.
    if (node?.kind === "object") node = node.members.findLast(({ key }) => key === step)?.value;
    else node = node?.kind === "array" ? node.items[Number(step)] : undefined;
  }
  return node;
}

/** Keys that appear twice in one object. Programs silently keep only the last one. */
export function repeatedKeys(root: JsonNode, most: number): { key: string; at: number }[] {
  const found: { key: string; at: number }[] = [];
  const visit = (node: JsonNode): void => {
    if (found.length >= most) return;
    if (node.kind === "array") node.items.forEach(visit);
    if (node.kind !== "object") return;
    const seen = new Set<string>();
    for (const { key, at, value } of node.members) {
      if (seen.has(key) && found.length < most) found.push({ key, at });
      seen.add(key);
      visit(value);
    }
  };
  visit(root);
  return found;
}

/** JSON is UTF-8, but Windows programs also write UTF-16 with a mark. */
export function decodeJson(bytes: Uint8Array): string {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new JsonError("encoding", 0);
  }
}
