export const textCodes = ["base64", "base64url", "url"] as const;
export type TextCode = (typeof textCodes)[number];
export type TextCodeProblem = "characters" | "length" | "percent" | "not-text";

/** Half of a character pair cannot be written as UTF-8. */
const whole = (text: string) => text.replace(/\p{Surrogate}/gu, "\ufffd");

export function encodeText(text: string, code: TextCode): string {
  if (code === "url") return encodeURIComponent(whole(text)).replace(/[!'()*]/g, (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`);
  let binary = "";
  for (const byte of new TextEncoder().encode(whole(text))) binary += String.fromCharCode(byte);
  const base64 = btoa(binary);
  return code === "base64" ? base64 : base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** Accepts line breaks, missing padding and both alphabets, because all of them occur in practice. */
export function decodeText(text: string, code: TextCode): { text: string } | { problem: TextCodeProblem } {
  let bytes: Uint8Array;
  if (code === "url") {
    if (/%(?![0-9a-f]{2})/i.test(text)) return { problem: "percent" };
    bytes = new Uint8Array([...whole(text).matchAll(/%([0-9a-f]{2})|[^%]+/gi)].flatMap(([part, hex]) => (hex ? [parseInt(hex, 16)] : [...new TextEncoder().encode(part)])));
  } else {
    const plain = text.replace(/\s/g, "").replaceAll("-", "+").replaceAll("_", "/").replace(/={1,2}$/, "");
    if (/[^a-z0-9+/]/i.test(plain)) return { problem: "characters" };
    if (plain.length % 4 === 1) return { problem: "length" };
    bytes = Uint8Array.from(atob(plain), (sign) => sign.charCodeAt(0));
  }
  try {
    return { text: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes) };
  } catch {
    return { problem: "not-text" };
  }
}
