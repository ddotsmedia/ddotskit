import { workflows } from "@ddotskit/tools/catalog";
import type { CreateZipSettings, ExtractZipSettings, RenameSettings } from "@ddotskit/tools/files";
import type { CompressSettings, ConvertSettings, CropSettings, ResizeSettings } from "@ddotskit/tools/image";
import type { PackSettings } from "@ddotskit/tools/website-pack";
import type { SplitSettings } from "@ddotskit/tools/pdf";
import type { CompareSettings, CsvToExcelSettings, ExcelToCsvSettings, UniqueSettings } from "@ddotskit/tools/tables";
import type { Recipe } from "@ddotskit/engine";
import type { Language } from "../components/language.tsx";
import type { Slug } from "../components/tool-cards.ts";
import { formatNames } from "./format-names.ts";

const summaries: { [slug in Slug]?: (settings: never, language: Language) => string } = {
  "website-image-pack": ({ widths, format, quality }: PackSettings, { t, say }) =>
    say(format === "image/png" ? t.recipes.summary : t.recipes.summaryQuality, { widths: widths.join(", "), format: formatNames[format], quality }),
  "resize-images": ({ by, percent, width, height }: ResizeSettings, { t, say }) =>
    by === "percent" ? say(t.recipes.percent, { percent }) : `\u2066${width ?? t.resize.automatic} × ${height ?? t.resize.automatic} px\u2069`,
  "crop-images": ({ ratio }: CropSettings, { t }) => (ratio === "free" ? t.crop.free : `\u2066${ratio}\u2069`),
  "convert-images": ({ format }: ConvertSettings) => formatNames[format],
  "compress-images": ({ kilobytes, format }: CompressSettings, { t, say, bytes }) => say(t.recipes.under, { size: bytes(kilobytes * 1000), format: formatNames[format] }),
  "rename-files": ({ pattern }: RenameSettings) => `\u2068${pattern}\u2069`,
  "create-zip": ({ compress }: CreateZipSettings, { t }) => (compress ? t.recipes.compressed : t.recipes.stored),
  "split-pdf": ({ by, count, ranges }: SplitSettings, { t, number }) => (by === "page" ? t.split.everyPage : by === "count" ? `${t.split.pagesEach}: ${number(count)}` : `\u2066${ranges}\u2069`),
  "csv-to-excel": ({ encoding, delimiter }: CsvToExcelSettings, { t }) => `${encoding === "auto" ? t.tables.automatic : t.tables.encodings[encoding]}, ${delimiter === "auto" ? t.tables.automatic : t.tables.delimiters[delimiter]}`,
  "excel-to-csv": ({ delimiter }: ExcelToCsvSettings, { t }) => t.tables.delimiters[delimiter],
  "remove-duplicate-rows": ({ columns }: UniqueSettings, { t }) => (columns.length > 0 ? columns.map((name) => `\u2068${name}\u2069`).join(", ") : t.unique.columnsAll),
  "compare-tables": ({ keys }: CompareSettings, { t }) => (keys.length > 0 ? keys.map((name) => `\u2068${name}\u2069`).join(", ") : t.compare.name),
  "extract-zip": ({ keepFolders }: ExtractZipSettings, { t }) => (keepFolders ? t.extract.keepFolders : t.extract.keepFoldersHint),
};

/** Finds the tool that can run a recipe exactly as written, and describes what it does. */
export function readTool(recipe: Recipe, language: Language): { slug: Slug; summary: string } | undefined {
  for (const workflow of workflows) {
    const settings = workflow.fromRecipe(recipe);
    if (settings === undefined) continue;
    const slug = workflow.slug as Slug;
    return { slug, summary: summaries[slug]?.(settings as never, language) ?? "" };
  }
  return undefined;
}
