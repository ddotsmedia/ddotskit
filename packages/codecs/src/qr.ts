import { encode } from "uqr";

/** How much of the code can be covered or damaged: about 7, 15, 25 or 30 percent. */
export const qrLevels = ["L", "M", "Q", "H"] as const;
export type QrLevel = (typeof qrLevels)[number];

/** Rows of dark and light squares, without the space around them. Undefined when the text is too long. */
export function qrSquares(text: string, level: QrLevel): boolean[][] | undefined {
  if (text === "") return undefined;
  try {
    return encode(text, { ecc: level, border: 0 }).data;
  } catch {
    return undefined;
  }
}

export interface QrLook {
  /** Empty squares on every side. Readers expect four. */
  margin: number;
  colour: string;
  background: string;
}

export function qrSvg(squares: readonly (readonly boolean[])[], { margin, colour, background }: QrLook): string {
  const side = squares.length + 2 * margin;
  const runs = squares.flatMap((row, y) => {
    const found: string[] = [];
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      const from = x;
      while (row[x + 1]) x++;
      const long = x - from + 1;
      found.push(`M${from + margin} ${y + margin}h${long}v1h-${long}z`);
    }
    return found;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${side * 10}" height="${side * 10}" shape-rendering="crispEdges"><path fill="${background}" d="M0 0h${side}v${side}H0z"/><path fill="${colour}" d="${runs.join("")}"/></svg>\n`;
}

export interface WifiAccess {
  name: string;
  password: string;
  security: "WPA" | "WEP" | "nopass";
  hidden: boolean;
}

/** The text that phones read as an offer to join a network. */
export function wifiText({ name, password, security, hidden }: WifiAccess): string {
  const safe = (text: string) => text.replace(/[\\;,":]/g, "\\$&");
  return `WIFI:T:${security};S:${safe(name)};${security === "nopass" ? "" : `P:${safe(password)};`}${hidden ? "H:true;" : ""};`;
}
