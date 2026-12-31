import { degrees, PDFArray, PDFDict, PDFDocument, PDFName, PDFRef, PDFStream, type PDFObject, type PDFPage } from "@cantoo/pdf-lib";

export interface PdfFacts {
  /** Sizes as the page is shown, before any new turn. */
  pages: { width: number; height: number }[];
  /** A new copy cannot keep a digital signature valid. */
  signed: boolean;
  /** Fields that can be filled in. */
  form: boolean;
  /** The file has a password or restrictions, which a new copy will not have. */
  secured: boolean;
}

export type PdfProblem = "damaged" | "locked" | "too-many-pages";
export class PdfError extends Error {
  readonly code: PdfProblem;
  constructor(code: PdfProblem) {
    super(code);
    this.code = code;
  }
}

/** Opens a document. Without a password, files that only have restrictions still open. */
export async function openPdf(file: Blob, password = ""): Promise<{ document: PDFDocument; secured: boolean }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let secured: boolean;
  try {
    secured = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false })).isEncrypted;
  } catch {
    throw new PdfError("damaged");
  }
  try {
    const document = await PDFDocument.load(bytes, { password, updateMetadata: false, throwOnInvalidObject: false });
    // Reading the pages finds damage that loading does not.
    if (document.getPageCount() === 0) throw new PdfError("damaged");
    return { document, secured };
  } catch {
    throw new PdfError(secured ? "locked" : "damaged");
  }
}

const quarter = (angle: number) => (((Math.round(angle / 90) * 90) % 360) + 360) % 360;

function pageSizes(document: PDFDocument) {
  return document.getPages().map((page) => {
    const { width, height } = page.getCropBox();
    return quarter(page.getRotation().angle) % 180 === 0 ? { width, height } : { width: height, height: width };
  });
}

export async function readPdf(file: Blob, maxPages: number, password?: string): Promise<PdfFacts> {
  const { document, secured } = await openPdf(file, password);
  if (document.getPageCount() > maxPages) throw new PdfError("too-many-pages");
  let signed = false;
  for (const [, object] of document.context.enumerateIndirectObjects()) {
    if (object instanceof PDFDict && object.has(PDFName.of("ByteRange"))) signed = true;
  }
  let form: boolean;
  try {
    form = document.catalog.has(PDFName.of("AcroForm")) && document.getForm().getFields().length > 0;
  } catch {
    // A form that cannot be read cannot be kept, so it is reported as one.
    form = true;
  }
  return { pages: pageSizes(document), signed, form, secured };
}

export interface PageChoice {
  /** Position of the file in the list of inputs. */
  input: number;
  page: number;
  /** Clockwise, in degrees, added to the turn that the page already has. */
  turn: number;
}

/** Hangs the pages on the root of the page tree in a new order. They stay the same objects, so links and fields still find them. */
function reorder(document: PDFDocument, order: readonly PDFPage[]) {
  const root = document.catalog.Pages();
  const rootRef = document.catalog.get(PDFName.of("Pages"))!;
  for (const { node } of order) {
    // A page can take these from the branch it hangs on, which it is about to leave.
    for (const name of ["Resources", "MediaBox", "CropBox", "Rotate"].map((key) => PDFName.of(key))) {
      const value = node.getInheritableAttribute(name);
      if (value && !node.has(name)) node.set(name, value);
    }
  }
  for (const { node } of order) node.set(PDFName.of("Parent"), rootRef);
  root.set(PDFName.of("Kids"), document.context.obj(order.map(({ ref }) => ref)));
  root.set(PDFName.of("Count"), document.context.obj(order.length));
}

/**
 * Removes objects that nothing in the document leads to. Left over from the original are its password
 * settings, which would make the copy ask for a password, and versions that an editor had replaced.
 */
function dropUnused({ context }: PDFDocument) {
  const used = new Set<PDFObject>();
  const open: (PDFObject | undefined)[] = [context.trailerInfo.Root, context.trailerInfo.Info];
  while (open.length > 0) {
    const object = open.pop();
    if (!object || used.has(object)) continue;
    used.add(object);
    if (object instanceof PDFRef) open.push(context.lookup(object));
    else if (object instanceof PDFDict) open.push(...object.values());
    else if (object instanceof PDFArray) open.push(...object.asArray());
    else if (object instanceof PDFStream) open.push(object.dict);
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!used.has(ref)) context.delete(ref);
}

/** A signature vouches for the original bytes. In a changed copy it would only show up as broken. */
function dropSignatures({ context, catalog }: PDFDocument) {
  const value = PDFName.of("V");
  for (const [, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict)) continue;
    const signature = context.lookup(object.get(value));
    if (signature instanceof PDFDict && signature.has(PDFName.of("ByteRange"))) object.delete(value);
  }
  catalog.delete(PDFName.of("Perms"));
  const form = context.lookup(catalog.get(PDFName.of("AcroForm")));
  if (form instanceof PDFDict) form.delete(PDFName.of("SigFlags"));
}

/** Builds a new document from pages of others, then reopens it and compares it with the plan. */
export async function assemblePdf(inputs: readonly { file: Blob; password?: string }[], pages: readonly PageChoice[]): Promise<Blob> {
  const opened = await Promise.all(inputs.map(async ({ file, password }) => (await openPdf(file, password)).document));
  opened.forEach(dropSignatures);
  const [only] = opened;
  // A complete document is changed in place, which keeps its links, bookmarks and form.
  const inPlace = opened.length === 1 && pages.length === only!.getPageCount() && new Set(pages.map(({ page }) => page)).size === pages.length;
  const target = inPlace ? only! : await PDFDocument.create({ updateMetadata: false });
  const expected: { width: number; height: number }[] = [];
  const sizes = opened.map(pageSizes);
  let made: PDFPage[];
  if (inPlace) {
    const all = target.getPages();
    made = pages.map(({ page }) => all[page]!);
    if (pages.some(({ page }, at) => page !== at)) reorder(target, made);
    dropUnused(target);
  } else {
    // Pages are copied one document at a time, so fonts and pictures they share are stored once.
    const wanted = opened.map((_, input) => [...new Set(pages.filter((choice) => choice.input === input).map(({ page }) => page))]);
    const copies: PDFPage[][] = [];
    for (const [input, document] of opened.entries()) copies.push(await target.copyPages(document, wanted[input]!));
    made = pages.map(({ input, page }) => copies[input]![wanted[input]!.indexOf(page)]!);
    for (const page of made) target.addPage(page);
  }
  pages.forEach(({ input, page, turn }, at) => {
    const { width, height } = sizes[input]![page]!;
    const turned = quarter(turn);
    expected.push(turned % 180 === 0 ? { width, height } : { width: height, height: width });
    if (turned !== 0) made[at]!.setRotation(degrees(quarter(made[at]!.getRotation().angle + turned)));
  });
  const content = new Blob([(await target.save({ rewrite: true, updateFieldAppearances: false })) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
  const { document, secured } = await openPdf(content);
  const found = pageSizes(document);
  const matches = !secured && found.length === expected.length && found.every(({ width, height }, at) => Math.abs(width - expected[at]!.width) < 0.01 && Math.abs(height - expected[at]!.height) < 0.01);
  if (!matches) throw new PdfError("damaged");
  return content;
}
