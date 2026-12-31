import { z } from "zod";
import { defineTool } from "../runtime/workflow.ts";

/** Neither the text nor the key is a setting, so a saved recipe cannot carry them. */
const settingsSchema = z.strictObject({ form: z.enum(["hex", "base64"]) });
export type HashSettings = z.infer<typeof settingsSchema>;

export const textHashes = ["SHA-256", "SHA-512", "SHA-384", "SHA-1"] as const;
export type TextHash = (typeof textHashes)[number];

/** With a key, the result is an HMAC, which only someone with the same key can make. */
export async function hashText(text: string, hash: TextHash, form: HashSettings["form"], key = ""): Promise<string> {
  const [content, secret] = [text, key].map((own) => new TextEncoder().encode(own)) as [Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>];
  const digest =
    key === ""
      ? await crypto.subtle.digest(hash, content)
      : await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash }, false, ["sign"]), content);
  const bytes = new Uint8Array(digest);
  return form === "hex" ? Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("") : btoa(String.fromCharCode(...bytes));
}

export const hashTool = defineTool<HashSettings>({
  id: "D08",
  slug: "hash-text",
  version: 1,
  studio: "developer",
  acceptedTypes: [],
  outputTypes: [],
  mode: "on-device",
  limits: { maxFiles: 0, maxBytesPerFile: 0 },
  capabilities: ["preview", "undo"],
  inspection: "none",
  plan: () => ({ outputs: [] }),
  settingsSchema,
  defaults: { form: "hex" },
});
