import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { readToken } from "./token.ts";

const part = (value: unknown) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
function sign(header: object, payload: unknown) {
  const body = `${part(header)}.${part(payload)}`;
  return `${body}.${createHmac("sha256", "key").update(body).digest("base64url")}`;
}

describe("readToken", () => {
  it("shows the header, the claims and the times", () => {
    const text = sign({ alg: "HS256", typ: "JWT" }, { sub: "42", name: "ليلى", iat: 1_800_000_000, exp: 1_800_003_600 });
    expect(readToken(`  Bearer ${text}\n`)).toEqual({
      token: { header: '{\n  "alg": "HS256",\n  "typ": "JWT"\n}', payload: '{\n  "sub": "42",\n  "name": "ليلى",\n  "iat": 1800000000,\n  "exp": 1800003600\n}', algorithm: "HS256", unsigned: false, times: { issued: 1_800_000_000_000, ends: 1_800_003_600_000 } },
    });
  });
  it("keeps every digit of long numbers", () => {
    const read = readToken(sign({ alg: "HS256" }, '{"id":12345678901234567890}'));
    expect("token" in read && read.token.payload).toContain("12345678901234567890");
  });
  it("points out tokens that nothing signs", () => {
    const read = readToken(`${part({ alg: "none" })}.${part({ admin: true })}.`);
    expect("token" in read && read.token.unsigned).toBe(true);
  });
  it("says what is wrong", () => {
    const good = part({ alg: "HS256" });
    expect(["", "hello", `${good}.${good}`, "a.b.c.d.e", `x!.${good}.s`, `${good}.${part("[1]")}.s`, `${good}.${part("{")}.s`].map((text) => readToken(text))).toEqual(
      ["parts", "parts", "parts", "encrypted", "header", "payload", "payload"].map((problem) => ({ problem })),
    );
  });
  it("ignores times that are no times", () => {
    const read = readToken(sign({ alg: "HS256" }, { exp: 1e300, iat: "today" }));
    expect("token" in read && read.token.times).toEqual({});
  });
});
