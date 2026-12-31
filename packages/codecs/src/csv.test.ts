import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decodeText, delimiters, detectDelimiter, detectEncoding, looksLikeFormula, parseCsv, writeCsv } from "./csv.ts";
import { columnNames, plainNumber } from "./table.ts";

const plain = { delimiter: ",", byteOrderMark: false, protectFormulas: false } as const;

describe("parseCsv", () => {
  it("reads quotes, line breaks inside fields, empty fields and every line ending", () => {
    expect(parseCsv('a,"b ""x"" , y"\r\n1,"two\nlines"\n\n,\r3,', ",")).toEqual([["a", 'b "x" , y'], ["1", "two\nlines"], ["", ""], ["3", ""]]);
    expect(parseCsv('say "hi",2', ",")).toEqual([['say "hi"', "2"]]);
    expect(parseCsv('"never closed, 1\n2', ",")).toEqual([["never closed, 1\n2"]]);
    expect(parseCsv("", ",")).toEqual([]);
  });
  it("keeps spaces and identifiers exactly", () => {
    expect(parseCsv(" 001 ;1", ";")).toEqual([[" 001 ", "1"]]);
  });
  it("stops at the limit", () => {
    expect(() => parseCsv("1,2,3", ",", 2)).toThrow("too-many-cells");
  });
  it("reads back everything that writeCsv writes", () => {
    const cell = fc.stringMatching(/^[a-z0-9 ,;|\t"'\r\n=@+-]{0,6}$/);
    fc.assert(
      fc.property(fc.array(fc.array(cell, { minLength: 1, maxLength: 4 }), { maxLength: 6 }), fc.constantFrom(...delimiters), (rows, delimiter) => {
        expect(parseCsv(writeCsv(rows, { ...plain, delimiter }), delimiter)).toEqual(rows);
      }),
    );
  });
});

describe("writeCsv", () => {
  it("makes formula-like text safe, and leaves numbers alone", () => {
    for (const text of ["=1+1", "@SUM(A1)", "+cmd|' /C calc'!A0", "-2+3", "\t=1", "-x"]) expect(looksLikeFormula(text)).toBe(true);
    for (const text of ["-5", "+971 50 123", "-1.5", "a=b", "", "001"]) expect(looksLikeFormula(text)).toBe(false);
    expect(writeCsv([["=1+1", -5, "-5"]], { ...plain, protectFormulas: true })).toBe("'=1+1,-5,-5\r\n");
  });
});

describe("detection", () => {
  it("finds the delimiter that splits rows evenly", () => {
    expect(detectDelimiter("name;price\nLamp, small;1,5\nChair;2,5")).toBe(";");
    expect(detectDelimiter("a\tb\n1\t2")).toBe("\t");
    expect(detectDelimiter("only one column\nof text")).toBe(",");
  });
  it("tells encodings apart and reads them", () => {
    const arabic1256 = Uint8Array.from([0xe3, 0xd1, 0xcd, 0xc8, 0xc7, 0x2c, 0x31]);
    expect(detectEncoding(arabic1256)).toBe("windows-1256");
    expect(decodeText(arabic1256, "windows-1256")).toBe("مرحبا,1");
    expect(detectEncoding(Uint8Array.from([0x63, 0x61, 0x66, 0xe9, 0x2c, 0x31]))).toBe("windows-1252");
    expect(detectEncoding(new TextEncoder().encode("مرحبا"))).toBe("utf-8");
    const utf16 = Uint8Array.from([0xff, 0xfe, 0x61, 0, 0x2c, 0]);
    expect([detectEncoding(utf16), decodeText(utf16, "utf-16le")]).toEqual(["utf-16le", "a,"]);
    expect(decodeText(Uint8Array.from([0xef, 0xbb, 0xbf, 0x61]), "utf-8")).toBe("a");
  });
});

it("recognises only numbers that survive the change", () => {
  expect(["1", "-2.50", "0.5", "123456789012345"].map(plainNumber)).toEqual([1, -2.5, 0.5, 123456789012345]);
  for (const text of ["001", "1e5", "1,000", "+1", " 1", "", "1234567890123456", "1."]) expect(plainNumber(text)).toBeUndefined();
});

it("gives every column a name of its own", () => {
  expect(columnNames(["id", "", "id", null], 5, true)).toEqual(["id", "#2", "id (2)", "#4", "#5"]);
  expect(columnNames(["x"], 2, false)).toEqual(["#1", "#2"]);
});
