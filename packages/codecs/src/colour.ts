export interface Rgb {
  r: number;
  g: number;
  b: number;
}
/** Even lightness steps look even. `h` is in degrees. */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const byte = (value: number) => Math.min(255, Math.max(0, Math.round(value)));
export const toHex = ({ r, g, b }: Rgb) => `#${[r, g, b].map((value) => byte(value).toString(16).padStart(2, "0")).join("")}`;
export const fromHex = (hex: string): Rgb => ({ r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) });

/** Reads #abc, #aabbcc, rgb() and hsl(), as people copy them from design programs. Returns six-digit hex. */
export function parseColour(text: string): string | undefined {
  const plain = text.trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(plain)?.[1];
  if (hex) return `#${hex.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex}`;
  const [, kind, inside = ""] = /^(rgb|hsl)a?\(([^()]*)\)$/.exec(plain) ?? [];
  const [body = "", alpha] = inside.split("/").map((part) => part.trim());
  const parts = body.split(/\s*,\s*|\s+/);
  if (alpha === undefined && parts.length === 4 && isOpaque(parts[3]!)) parts.pop();
  // Contrast is not defined for a see-through colour until what lies behind it is known.
  if (!kind || parts.length !== 3 || (alpha !== undefined && !isOpaque(alpha))) return undefined;
  if (kind === "rgb") {
    const values = parts.map((part) => (/^\d+(\.\d+)?%$/.test(part) ? parseFloat(part) * 2.55 : /^\d+(\.\d+)?$/.test(part) ? Number(part) : NaN));
    return values.every((value) => value >= 0 && value <= 255) ? toHex({ r: values[0]!, g: values[1]!, b: values[2]! }) : undefined;
  }
  const hue = /^-?\d+(\.\d+)?(deg)?$/.test(parts[0]!) ? parseFloat(parts[0]!) : NaN;
  const [s, l] = parts.slice(1).map((part) => (/^\d+(\.\d+)?%?$/.test(part) ? parseFloat(part) / 100 : NaN)) as [number, number];
  if (Number.isNaN(hue) || !(s >= 0 && s <= 1 && l >= 0 && l <= 1)) return undefined;
  const channel = (offset: number) => {
    const k = (offset + (((hue % 360) + 360) % 360) / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex({ r: channel(0), g: channel(8), b: channel(4) });
}
const isOpaque = (alpha: string) => /^(1(\.0+)?|100%)$/.test(alpha);

export function hslText(hex: string): string {
  const [r, g, b] = Object.values(fromHex(hex)).map((value) => value / 255) as [number, number, number];
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const l = (most + least) / 2;
  const range = most - least;
  const s = range === 0 ? 0 : range / (1 - Math.abs(2 * l - 1));
  const h = range === 0 ? 0 : most === r ? ((g - b) / range + 6) % 6 : most === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return `hsl(${Math.round(h * 60) % 360} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}
export const rgbText = (hex: string) => `rgb(${Object.values(fromHex(hex)).join(" ")})`;

const linear = (value: number) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
const curved = (value: number) => 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);

export function luminance({ r, g, b }: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The ratio of WCAG 2, from 1 to 21. */
export function contrast(first: string, second: string): number {
  const [dark, light] = [luminance(fromHex(first)), luminance(fromHex(second))].sort((a, b) => a - b) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}
/** Never rounds up, so 4.499 does not read as a pass. */
export const contrastText = (ratio: number) => (Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2);

export function toOklab({ r, g, b }: Rgb): [number, number, number] {
  const [red, green, blue] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

export function toOklch(hex: string): Oklch {
  const [l, a, b] = toOklab(fromHex(hex));
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** Gives up colourfulness, not lightness or hue, when a screen cannot show the colour. */
export function fromOklch({ l, c, h }: Oklch): string {
  const angle = (h * Math.PI) / 180;
  const channels = (chroma: number) => {
    const [a, b] = [chroma * Math.cos(angle), chroma * Math.sin(angle)];
    const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const middle = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const small = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * long - 3.3077115913 * middle + 0.2309699292 * small, -1.2684380046 * long + 2.6097574011 * middle - 0.3413193965 * small, -0.0041960863 * long - 0.7034186147 * middle + 1.707614701 * small];
  };
  const fits = (chroma: number) => channels(chroma).every((value) => value >= -0.0005 && value <= 1.0005);
  let chroma = c;
  if (!fits(c)) {
    let [low, high] = [0, c];
    for (let step = 0; step < 20; step++) {
      const middle = (low + high) / 2;
      if (fits(middle)) low = middle;
      else high = middle;
    }
    chroma = low;
  }
  const [r, g, b] = channels(chroma).map((value) => curved(Math.max(0, value))) as [number, number, number];
  return toHex({ r, g, b });
}

/** The closest shade of a colour that reaches a ratio, or undefined when neither lighter nor darker is enough. */
export function nearestPassing(colour: string, against: string, ratio: number): string | undefined {
  if (contrast(colour, against) >= ratio) return colour;
  const { l, c, h } = toOklch(colour);
  const found = [-1, 1].flatMap((direction) => {
    const end = direction < 0 ? 0 : 1;
    const shade = (share: number) => fromOklch({ l: l + (end - l) * share, c, h });
    if (contrast(shade(1), against) < ratio) return [];
    let [low, high] = [0, 1];
    for (let step = 0; step < 16; step++) {
      const middle = (low + high) / 2;
      // Between the two colours contrast first falls, so only the far side counts.
      const passes = contrast(shade(middle), against) >= ratio;
      if (passes) high = middle;
      else low = middle;
    }
    return [{ colour: shade(high), change: Math.abs(end - l) * high }];
  });
  return found.sort((a, b) => a.change - b.change)[0]?.colour;
}
