import { degrees, PDFDocument, PDFName, PDFPageLeaf } from "@cantoo/pdf-lib";
import { describe, expect, it } from "vitest";
import { assemblePdf, readPdf } from "./pdf.ts";

async function sample(widths: number[], change?: (document: PDFDocument) => void) {
  const document = await PDFDocument.create();
  for (const width of widths) document.addPage([width, 200]).drawText(`Page ${width}`);
  change?.(document);
  return new Blob([(await document.save()) as Uint8Array<ArrayBuffer>]);
}
const widths = async (file: Blob, password?: string) => (await readPdf(file, 100, password)).pages.map(({ width, height }) => `${width}x${height}`);
const page = (input: number, number: number, turn = 0) => ({ input, page: number, turn });

describe("PDF", () => {
  it("puts pages of several files in any order and turns only the chosen one", async () => {
    const [a, b] = [await sample([100, 110]), await sample([300])];
    const before = await a.arrayBuffer();
    const merged = await assemblePdf([{ file: b }, { file: a }], [page(0, 0), page(1, 0), page(1, 1, 90)]);
    expect(await widths(merged)).toEqual(["300x200", "100x200", "200x110"]);
    expect(await a.arrayBuffer()).toEqual(before);
  });
  it("adds a turn to the one a page already has", async () => {
    const file = await sample([100], (document) => document.getPage(0).setRotation(degrees(270)));
    expect(await widths(file)).toEqual(["200x100"]);
    const turned = await PDFDocument.load(await (await assemblePdf([{ file }], [page(0, 0, 180)])).arrayBuffer());
    expect(turned.getPage(0).getRotation().angle).toBe(90);
  });
  it("keeps a form when pages are only turned or moved", async () => {
    const file = await sample([100, 110], (document) => document.getForm().createTextField("name").addToPage(document.getPage(0)));
    const moved = await assemblePdf([{ file }], [page(0, 1), page(0, 0)]);
    expect(await widths(moved)).toEqual(["110x200", "100x200"]);
    expect((await readPdf(moved, 100)).form).toBe(true);
  });
  it("leaves removed pages out of the file", async () => {
    const file = await sample([100, 110, 120]);
    const kept = await assemblePdf([{ file }], [page(0, 2), page(0, 0)]);
    expect(await widths(kept)).toEqual(["120x200", "100x200"]);
    const document = await PDFDocument.load(await kept.arrayBuffer());
    expect(document.context.enumerateIndirectObjects().filter(([, object]) => object instanceof PDFPageLeaf)).toHaveLength(2);
  });
  it("asks for the password, opens with it, and writes a copy without one", async () => {
    const document = await PDFDocument.create();
    document.addPage([100, 200]);
    document.encrypt({ userPassword: "open", ownerPassword: "own" });
    const file = new Blob([(await document.save()) as Uint8Array<ArrayBuffer>]);
    await expect(readPdf(file, 100)).rejects.toThrow("locked");
    await expect(readPdf(file, 100, "wrong")).rejects.toThrow("locked");
    expect(await readPdf(file, 100, "open")).toMatchObject({ secured: true, pages: [{ width: 100 }] });
    expect(await readPdf(await assemblePdf([{ file, password: "open" }], [page(0, 0)]), 100)).toMatchObject({ secured: false });
  });
  it("notices signatures, damage and too many pages", async () => {
    const signed = await sample([100], (document) => {
      const signature = document.context.register(document.context.obj({ Type: "Sig", Filter: "Adobe.PPKLite", ByteRange: [0, 1, 2, 3] }));
      const field = document.context.register(document.context.obj({ FT: "Sig", V: signature }));
      document.catalog.set(PDFName.of("AcroForm"), document.context.obj({ Fields: [field], SigFlags: 3 }));
    });
    expect((await readPdf(await assemblePdf([{ file: signed }], [page(0, 0, 90)]), 100)).signed).toBe(false);
    expect((await readPdf(signed, 100)).signed).toBe(true);
    await expect(readPdf(new Blob(["not a pdf"]), 100)).rejects.toThrow("damaged");
    await expect(readPdf(await sample([1, 2, 3]), 2)).rejects.toThrow("too-many-pages");
  });
});
