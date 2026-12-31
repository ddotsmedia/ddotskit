import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decodeText, encodeText, textCodes } from "./text-code.ts";

describe("text codes", () => {
  it.each(textCodes)("%s returns every text", (code) => {
    fc.assert(fc.property(fc.string({ unit: "grapheme" }), (text) => void expect(decodeText(encodeText(text, code), code)).toEqual({ text })));
  });
  it("agrees with Node.js", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (text) => {
        expect(encodeText(text, "base64")).toBe(Buffer.from(text).toString("base64"));
        expect(encodeText(text, "base64url")).toBe(Buffer.from(text).toString("base64url"));
      }),
    );
    expect(encodeText("a b&c=مرحبا!", "url")).toBe("a%20b%26c%3D%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%21");
  });
  it("accepts line breaks, missing padding and both alphabets", () => {
    expect(["aGk/\r\n aGk+", "aGk", "8J+YgA", "8J-YgA=="].map((text) => decodeText(text, "base64"))).toEqual([{ text: "hi?hi>" }, { text: "hi" }, { text: "😀" }, { text: "😀" }]);
    expect(decodeText("http://a/?q=%D9%85+é", "url")).toEqual({ text: "http://a/?q=م+é" });
  });
  it("says what is wrong", () => {
    expect([["a$b", "base64"], ["abcde", "base64"], ["/w==", "base64"], ["50%", "url"], ["%ff", "url"]].map(([text, code]) => decodeText(text!, code as "url"))).toEqual(["characters", "length", "not-text", "percent", "not-text"].map((problem) => ({ problem })));
    expect(encodeText("\ud800", "url")).toBe("%EF%BF%BD");
  });
});
