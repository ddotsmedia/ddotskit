export const markPlaces = ["tile", "nw", "n", "ne", "w", "c", "e", "sw", "s", "se"] as const;
export type MarkPlace = (typeof markPlaces)[number];

/** Text that is drawn over a picture. */
export interface Mark {
  text: string;
  place: MarkPlace;
  /** Height of the letters, in percent of the picture's middle side length. */
  size: number;
  /** From 1 to 100. */
  opacity: number;
  colour: string;
}

type Drawing = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Draws the same in the page, for the preview, and in the worker, for the finished picture. */
export function drawMark(drawing: Drawing, width: number, height: number, { text, place, size, opacity, colour }: Mark): void {
  const font = (pixels: number) => `650 ${pixels}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
  const side = (width + height) / 2;
  const margin = side * 0.03;
  let letters = Math.max(4, (side * size) / 100);
  drawing.save();
  drawing.globalAlpha = opacity / 100;
  drawing.fillStyle = colour;
  drawing.textAlign = "center";
  drawing.textBaseline = "middle";
  // The first letter with a direction decides where punctuation goes.
  drawing.direction = /^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufefc]/u.test(text) ? "rtl" : "ltr";
  drawing.font = font(letters);
  let long = drawing.measureText(text).width;
  if (place === "tile") {
    // Slanted lines of text reach every corner, so the mark cannot be cut away.
    const [across, down] = [long + letters * 2, letters * 3.2];
    const reach = Math.hypot(width, height) / 2;
    drawing.translate(width / 2, height / 2);
    drawing.rotate(-Math.PI / 6);
    for (let row = -Math.ceil(reach / down); row * down <= reach; row++) {
      const shift = row % 2 === 0 ? 0 : across / 2;
      for (let column = -Math.ceil(reach / across) - 1; column * across <= reach + across; column++) drawing.fillText(text, column * across + shift, row * down);
    }
  } else {
    const room = Math.max(1, width - 2 * margin);
    if (long > room) {
      letters *= room / long;
      drawing.font = font(letters);
      long = room;
    }
    const x = place.includes("w") ? margin + long / 2 : place.includes("e") ? width - margin - long / 2 : width / 2;
    const y = place.startsWith("n") ? margin + letters / 2 : place.startsWith("s") ? height - margin - letters / 2 : height / 2;
    drawing.fillText(text, x, y);
  }
  drawing.restore();
}
