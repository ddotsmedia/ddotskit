import { contrast } from "@ddotskit/codecs/colour";
import { qrLevels, wifiText, type WifiAccess } from "@ddotskit/codecs/qr";
import { z } from "zod";
import { colour } from "../image/shared.ts";
import { defineTool } from "../runtime/workflow.ts";

export { qrLevels, qrSquares, qrSvg, type QrLevel } from "@ddotskit/codecs/qr";

/** What the code says is never a setting, so a saved recipe cannot carry a link or a Wi-Fi password. */
const settingsSchema = z.strictObject({ level: z.enum(qrLevels), margin: z.number().int().min(0).max(10), colour, background: colour });
export type QrSettings = z.infer<typeof settingsSchema>;

export interface QrContent {
  kind: "text" | "wifi";
  text: string;
  wifi: WifiAccess;
}
export const emptyQr: QrContent = { kind: "text", text: "", wifi: { name: "", password: "", security: "WPA", hidden: false } };

export const qrText = ({ kind, text, wifi }: QrContent) => (kind === "text" ? text.trim() : wifi.name === "" ? "" : wifiText(wifi));

/** Things that stop some phones from reading the code. */
export function qrWarnings({ margin, colour, background }: QrSettings): ("contrast" | "inverted" | "margin")[] {
  const isDark = contrast(colour, "#ffffff") > contrast(background, "#ffffff");
  return [...(contrast(colour, background) < 4 ? ["contrast" as const] : isDark ? [] : ["inverted" as const]), ...(margin < 4 ? ["margin" as const] : [])];
}

export const qrTool = defineTool<QrSettings>({
  id: "G05",
  version: 1,
  slug: "qr-code",
  studio: "design",
  acceptedTypes: [],
  outputTypes: [],
  mode: "on-device",
  limits: { maxFiles: 0, maxBytesPerFile: 0 },
  capabilities: ["preview", "undo"],
  inspection: "none",
  settingsSchema,
  defaults: { level: "M", margin: 4, colour: "#171636", background: "#ffffff" },
  plan: () => ({ outputs: [] }),
});
