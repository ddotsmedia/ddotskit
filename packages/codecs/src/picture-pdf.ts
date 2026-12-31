import { PDFDocument } from "@cantoo/pdf-lib";
import { paperSizes } from "./pages.ts";
import { finishPdf } from "./pdf.ts";
import { exifOrientation, probeImage } from "./probe.ts";
import { withoutNotes } from "./strip.ts";

export interface PictureLayout {
  /** "fit" gives every page the shape of its picture. */
  paper: "fit" | keyof typeof paperSizes;
  /** Empty space on every side, in millimetres. */
  margin: number;
}

/** The most points that a side of a page can have. */
const longestSide = 14_400;
const pointsPerPixel = 0.75;
const pointsPerMillimetre = 72 / 25.4;

export interface Placed {
  page: { width: number; height: number };
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a picture goes on its page. A wide picture gets a page on its side. */
export function placePicture(picture: { width: number; height: number }, { paper, margin }: PictureLayout): Placed {
  const space = margin * pointsPerMillimetre;
  if (paper === "fit") {
    const scale = Math.min(pointsPerPixel, (longestSide - 2 * space) / Math.max(picture.width, picture.height));
    const [width, height] = [picture.width * scale, picture.height * scale];
    return { page: { width: width + 2 * space, height: height + 2 * space }, x: space, y: space, width, height };
  }
  const [short, long] = paperSizes[paper];
  const page = picture.width > picture.height ? { width: long, height: short } : { width: short, height: long };
  const scale = Math.min((page.width - 2 * space) / picture.width, (page.height - 2 * space) / picture.height);
  const [width, height] = [picture.width * scale, picture.height * scale];
  return { page, x: (page.width - width) / 2, y: (page.height - height) / 2, width, height };
}

/**
 * True when a JPEG can go into a PDF as it is. A PDF ignores the camera's note about which side is up,
 * and colours change when a profile is left out.
 */
export function isPlainJpeg(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length));
  for (let at = 2; at + 10 < bytes.length && bytes[at] === 0xff; ) {
    const marker = bytes[at + 1]!;
    const end = at + 2 + view.getUint16(at + 2);
    if (marker === 0xe2 && text(at + 4, 11) === "ICC_PROFILE") return false;
    if (marker === 0xe1 && text(at + 4, 4) === "Exif") {
      try {
        if (exifOrientation(view, at + 10, end) !== 1) return false;
      } catch {
        return false;
      }
    }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return marker <= 0xc2 && bytes[at + 4] === 8 && (bytes[at + 9] === 1 || bytes[at + 9] === 3);
    at = end;
  }
  return false;
}

/** Makes one page for each picture, in the given order. Camera details stay out of the file. */
export async function picturesToPdf(pictures: readonly Blob[], layout: PictureLayout): Promise<Blob> {
  const document = await PDFDocument.create({ updateMetadata: false });
  const expected: Placed["page"][] = [];
  for (const picture of pictures) {
    const bytes = new Uint8Array(await picture.arrayBuffer());
    const info = probeImage(bytes);
    if (!info) throw new PictureError();
    const kept = info.type === "image/jpeg" && isPlainJpeg(bytes);
    const embedded = kept ? await document.embedJpg(await withoutNotes(bytes, "image/jpeg").arrayBuffer()) : await redraw(document, picture, info.type === "image/png" || info.mayBeTransparent);
    if (embedded.width !== info.width || embedded.height !== info.height) throw new PictureError();
    const { page, ...place } = placePicture(info, layout);
    document.addPage([page.width, page.height]).drawImage(embedded, place);
    expected.push(page);
  }
  return finishPdf(document, expected);
}

/** A picture that the browser cannot open. */
export class PictureError extends Error {}

async function redraw(document: PDFDocument, picture: Blob, lossless: boolean) {
  const bitmap = await createImageBitmap(picture).catch(() => {
    throw new PictureError();
  });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  const redrawn = await (await canvas.convertToBlob(lossless ? { type: "image/png" } : { type: "image/jpeg", quality: 0.93 })).arrayBuffer();
  canvas.width = canvas.height = 0;
  if (lossless) return document.embedPng(redrawn);
  return document.embedJpg(await withoutNotes(new Uint8Array(redrawn), "image/jpeg").arrayBuffer());
}
