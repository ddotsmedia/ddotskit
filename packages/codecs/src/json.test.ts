import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decodeJson, JsonError, parseJson, placeOf, pointerOf, repeatedKeys, sameNumber, toValue, writeJson, findNode } from "./json.ts";
import { draftOf, looksLikeSchema, openSchema, SchemaError } from "./json-schema.ts";
import { readIco, writeIco } from "./ico.ts";

const pretty = { indent: "  ", sortKeys: false } as const;
const problem = (text: string, relaxed = false) => {
  try {
    parseJson(text, { relaxed });
    return "none";
  } catch (error) {
    const { line, column } = placeOf(text, (error as JsonError).at);
    return `${(error as JsonError).code} ${line}:${column}`;
  }
};

describe("parseJson", () => {
  it("agrees with JSON.parse on every valid document", () => {
    fc.assert(
      fc.property(fc.json({ maxDepth: 5 }), (text) => {
        expect(toValue(parseJson(text))).toEqual(JSON.parse(text));
        for (const indent of ["", "\t"] as const) expect(JSON.parse(writeJson(parseJson(text), { indent, sortKeys: false }))).toEqual(JSON.parse(text));
      }),
    );
  });
  it("accepts and refuses the same damaged text as JSON.parse", () => {
    const accepted = (read: () => unknown) => {
      try {
        read();
        return true;
      } catch {
        return false;
      }
    };
    fc.assert(
      fc.property(fc.json({ maxDepth: 3 }), fc.nat(), fc.constantFrom("", ",", '"', "{", "]", "0", "-", "\\", "\n", "e", ":", "\u00a0"), (text, where, piece) => {
        const at = where % (text.length + 1);
        const changed = text.slice(0, at) + piece + text.slice(at + 1);
        expect(accepted(() => parseJson(changed)), changed).toBe(accepted(() => JSON.parse(changed)));
      }),
      { numRuns: 2000 },
    );
  });
  it("says what is wrong and where", () => {
    expect(problem('{\n  "a": 1,\n  "b": [1, 2,]\n}')).toBe("trailing-comma 3:13");
    expect(problem('{"a": 1 "b": 2}')).toBe("missing-comma 1:9");
    expect(problem('{"a" 1}')).toBe("missing-colon 1:6");
    expect(problem("{'a': 1}")).toBe("single-quotes 1:2");
    expect(problem("{a: 1}")).toBe("unquoted 1:2");
    expect(problem('{"a": yes}')).toBe("unquoted 1:7");
    expect(problem('{"a": 01}')).toBe("number 1:7");
    expect(problem('{"a": "x\ny"}')).toBe("line-break 1:9");
    expect(problem('{"a": "\\x"}')).toBe("escape 1:8");
    expect(problem('{"a": [1')).toBe("end 1:9");
    expect(problem('{"a": "x')).toBe("end 1:7");
    expect(problem("{} {}")).toBe("extra 1:4");
    expect(problem("// note\n{}")).toBe("comment 1:1");
    expect(problem(" \n")).toBe("empty 2:1");
    expect(problem('["عربي", ]')).toBe("trailing-comma 1:8");
    expect(problem("[".repeat(100_000))).toMatch(/^too-deep/);
  });
  it("reads settings files with comments when asked", () => {
    expect(toValue(parseJson('// a\n{"a": [1, /* b */ 2,], "c": "//no",}\n', { relaxed: true }))).toEqual({ a: [1, 2], c: "//no" });
    expect(problem("{ /* open", true)).toBe("end 1:3");
  });
});

describe("writeJson", () => {
  it("keeps digits, key order and repeated keys", () => {
    const text = '{"10":12345678901234567890,"2":1.0,"a":1e400,"a":{},"b":[]}';
    expect(writeJson(parseJson(text), { indent: "", sortKeys: false })).toBe(text);
    expect(writeJson(parseJson(text), pretty)).toBe('{\n  "10": 12345678901234567890,\n  "2": 1.0,\n  "a": 1e400,\n  "a": {},\n  "b": []\n}\n');
    expect(writeJson(parseJson('{"b":1,"a":[{"d":1,"c":2}]}'), { indent: "", sortKeys: true })).toBe('{"a":[{"c":2,"d":1}],"b":1}');
  });
});

it("compares numbers exactly", () => {
  expect([["1", "1.0"], ["100", "1e2"], ["-0", "0"], ["0.10", "1E-1"], ["0e9", "0"]].every(([a, b]) => sameNumber(a!, b!))).toBe(true);
  expect([["1", "-1"], ["12345678901234567890", "12345678901234567891"], ["10", "1"]].some(([a, b]) => sameNumber(a!, b!))).toBe(false);
});

it("finds places and repeated keys", () => {
  const root = parseJson('{"a/b":{"~":[5,{"x":1,"x":2}]},"__proto__":1}');
  expect(findNode(root, pointerOf(["a/b", "~", 1, "x"]))).toMatchObject({ raw: "2" });
  expect(repeatedKeys(root, 5).map(({ key }) => key)).toEqual(["x"]);
  expect(Object.keys(toValue(root) as object)).toContain("__proto__");
});

it("reads UTF-8 and marked UTF-16 only", () => {
  expect(decodeJson(new TextEncoder().encode('"عربي"'))).toBe('"عربي"');
  expect(decodeJson(new Uint8Array([0xff, 0xfe, 0x31, 0]))).toBe("1");
  expect(() => decodeJson(new Uint8Array([0x22, 0xe9, 0x22]))).toThrow("encoding");
});

describe("openSchema", () => {
  const check = (schema: unknown, document: unknown) => openSchema(parseJson(JSON.stringify(schema)))(parseJson(JSON.stringify(document)), 50).violations.map(({ pointer, rule, expected }) => [pointer, rule, expected]);
  it("reports each broken rule once, at its own place", () => {
    const schema = {
      type: "object",
      required: ["id", "a/b"],
      additionalProperties: false,
      properties: { id: { type: "integer", minimum: 1 }, "a/b": {}, mail: { $ref: "#/$defs/mail" }, list: { items: { enum: ["x", "y"] }, maxItems: 2 }, kind: { oneOf: [{ type: "string" }, { type: "null" }] } },
      $defs: { mail: { type: "string", format: "email" } },
    };
    expect(check(schema, { id: 0, mail: "no", list: ["x", "q", "x"], kind: 3, extra: 1 })).toEqual([
      ["", "required", "a/b"],
      ["/id", "minimum", "1"],
      ["/mail", "format", "email"],
      ["/list", "maxItems", "2"],
      ["/list/1", "enum", "x, y"],
      ["/kind", "oneOf", '[{"type":"string"},{"type":"null"}]'],
      ["/extra", "additional", ""],
    ]);
    expect(check(schema, { id: 1, "a/b": 1 })).toEqual([]);
  });
  it("never leaves the file for a reference", () => {
    const refuse = (schema: unknown) => {
      try {
        openSchema(parseJson(JSON.stringify(schema)));
        return "accepted";
      } catch (error) {
        return (error as SchemaError).code;
      }
    };
    expect(["https://example.com/x.json", "other.json", "#/nope"].map(($ref) => refuse({ properties: { a: { $ref } } }))).toEqual(["remote", "remote", "remote"]);
    expect(refuse({ $id: "https://example.com/root.json", $defs: { a: { $id: "a.json" } }, $ref: "a.json" })).toBe("accepted");
    expect(refuse([1])).toBe("not-schema");
    expect(refuse({ $schema: "https://example.com/own" })).toBe("draft");
    expect(() => openSchema(parseJson('{"pattern":"("}'))(parseJson('"x"'), 1)).toThrow("not-schema");
  });
  it("recognises schemas and their version", () => {
    const seven = parseJson('{"$schema":"http://json-schema.org/draft-07/schema#","type":"object"}');
    expect([looksLikeSchema(seven), draftOf(seven), looksLikeSchema(parseJson('{"type":"a"}'))]).toEqual([true, "7", false]);
  });
});

it("icon files give back the pictures that went in", async () => {
  const pictures = [16, 256].map((size) => ({ size, png: new Blob([new Uint8Array(size)]) }));
  const read = await readIco(await writeIco(pictures));
  expect(await Promise.all(read.map(async ({ size, png }) => [size, (await png.arrayBuffer()).byteLength]))).toEqual([[16, 16], [256, 256]]);
});
