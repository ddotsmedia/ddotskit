import { JsonError, parseJson, toValue, writeJson, type JsonNode } from "./json.ts";
import { decodeText } from "./text-code.ts";

export type TokenProblem = "parts" | "encrypted" | "header" | "payload";
export interface TokenTimes {
  issued?: number;
  starts?: number;
  ends?: number;
}
export interface Token {
  header: string;
  payload: string;
  algorithm: string | undefined;
  /** Anyone can make such a token, because nothing signs it. */
  unsigned: boolean;
  /** In milliseconds. */
  times: TokenTimes;
}

/** Shows what a JSON Web Token says. Whether its signature is right needs a key, so this never claims it. */
export function readToken(text: string): { token: Token } | { problem: TokenProblem } {
  const parts = text.trim().replace(/^(authorization:\s*)?bearer\s+/i, "").replace(/^["']|["',;]+$/g, "").split(".");
  if (parts.length === 5) return { problem: "encrypted" };
  if (parts.length !== 3) return { problem: "parts" };
  const header = readPart(parts[0]!);
  if (!header) return { problem: "header" };
  const payload = readPart(parts[1]!);
  if (!payload) return { problem: "payload" };
  const [head, claims] = [toValue(header) as Record<string, unknown>, toValue(payload) as Record<string, unknown>];
  const algorithm = typeof head.alg === "string" ? head.alg : undefined;
  const time = (name: string) => {
    const value = claims[name];
    // A time further away than JavaScript can write is not a time.
    return typeof value === "number" && Math.abs(value) < 8.64e12 ? value * 1000 : undefined;
  };
  const [issued, starts, ends] = [time("iat"), time("nbf"), time("exp")];
  return {
    token: {
      header: writeJson(header, { indent: "  ", sortKeys: false }).trimEnd(),
      payload: writeJson(payload, { indent: "  ", sortKeys: false }).trimEnd(),
      algorithm,
      unsigned: algorithm?.toLowerCase() === "none" || parts[2] === "",
      times: { ...(issued !== undefined && { issued }), ...(starts !== undefined && { starts }), ...(ends !== undefined && { ends }) },
    },
  };
}

function readPart(part: string): JsonNode | undefined {
  const decoded = decodeText(part, "base64url");
  if (!("text" in decoded) || part === "") return undefined;
  try {
    const node = parseJson(decoded.text);
    return node.kind === "object" ? node : undefined;
  } catch (error) {
    if (error instanceof JsonError) return undefined;
    throw error;
  }
}
