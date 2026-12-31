import { describe, expect, it } from "vitest";
import { toolCards } from "../app/tool-cards.ts";
import { ar } from "../i18n/ar.ts";
import { en } from "../i18n/en.ts";
import { findTools } from "./find-tools.ts";

const first = (query: string, messages = en) => findTools(toolCards, messages.tools, query)[0]?.slug;

describe("findTools", () => {
  it("finds tools by name, format, task and synonym", () => {
    expect(["resize", "unzip", "JPG to PNG", "same files", "16:9", "bulk rename", "kb"].map((query) => first(query))).toEqual([
      "resize-images", "extract-zip", "convert-images", "find-duplicate-files", "crop-images", "rename-files", "compress-images",
    ]);
  });
  it("finds the later tools by what people call them", () => {
    expect(["jpg to pdf", "encrypt pdf", "unlock pdf", "page numbers", "wifi", "base64", "sha256", "mirror", "copyright", "merge csv", "remove columns"].map((query) => first(query))).toEqual([
      "images-to-pdf", "protect-pdf", "remove-pdf-password", "number-pdf-pages", "qr-code", "encode-text", "file-checksums", "rotate-images", "watermark-images", "join-tables", "choose-columns",
    ]);
    expect(["واي فاي", "دمج جداول", "تشفير"].map((query) => first(query, ar))).toEqual(["qr-code", "join-tables", "protect-pdf"]);
  });
  it("finds the newest tools by what people call them", () => {
    expect(["exif", "gps", "black and white", "brightness", "hmac", "gradient", "001"].map((query) => first(query))).toEqual(["photo-details", "photo-details", "adjust-images", "adjust-images", "hash-text", "css-gradient", "join-files"]);
    expect(["sha256", "merge csv", "unzip"].map((query) => first(query))).toEqual(["file-checksums", "join-tables", "extract-zip"]);
  });
  it("understands a whole request", () => {
    expect(findTools(toolCards, en.tools, "make a photo smaller").slice(0, 2).map(({ slug }) => slug).sort()).toEqual(["compress-images", "resize-images"]);
  });
  it("ignores Arabic spelling variants, vowel marks and the article", () => {
    expect(["قص الصور", "فك الضغط", "إعادة تسميه", "اعادة تسمية", "ملفات مُكرّرة"].map((query) => first(query, ar))).toEqual(["crop-images", "extract-zip", "rename-files", "rename-files", "find-duplicate-files"]);
  });
  it("lists everything for an empty search and nothing for nonsense", () => {
    expect(findTools(toolCards, en.tools, "  ")).toHaveLength(toolCards.length);
    expect(findTools(toolCards, en.tools, "zzz")).toEqual([]);
  });
  it("has text for every tool", () => {
    expect(toolCards.map(({ slug }) => slug).sort()).toEqual(Object.keys(en.tools).sort());
  });
});
