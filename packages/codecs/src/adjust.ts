export interface Adjustment {
  /** From -100 to 100. 0 leaves the picture as it is. */
  brightness: number;
  contrast: number;
  /** -100 leaves only greys. */
  saturation: number;
  /** Positive is warmer, negative is cooler. */
  warmth: number;
}

/**
 * Changes colours in place. The preview and the finished picture both use this,
 * because Safari cannot do it while drawing and other browsers round differently.
 */
export function adjustPixels(pixels: Uint8ClampedArray, { brightness, contrast, saturation, warmth }: Adjustment): void {
  // A curve instead of adding, so that black stays black, white stays white and no detail is cut off.
  const power = 2 ** (-brightness / 50);
  const slope = contrast >= 0 ? 1 + contrast / 50 : 1 + contrast / 125;
  const curve = (gain: number) =>
    Float32Array.from({ length: 256 }, (_, value) => {
      const light = Math.min(1, (value / 255) ** power * gain);
      return Math.min(1, Math.max(0, (light - 0.5) * slope + 0.5)) * 255;
    });
  const [red, green, blue] = [curve(1 + warmth / 400), curve(1), curve(1 - warmth / 400)];
  const strength = saturation >= 0 ? 1 + saturation / 50 : 1 + saturation / 100;
  for (let at = 0; at < pixels.length; at += 4) {
    const [r, g, b] = [red[pixels[at]!]!, green[pixels[at + 1]!]!, blue[pixels[at + 2]!]!];
    const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    pixels[at] = grey + (r - grey) * strength;
    pixels[at + 1] = grey + (g - grey) * strength;
    pixels[at + 2] = grey + (b - grey) * strength;
  }
}
