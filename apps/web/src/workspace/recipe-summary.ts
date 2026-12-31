import { workflows } from "@ddotskit/tools/catalog";
import type { CreateZipSettings, ExtractZipSettings, RenameSettings, ChecksumSettings, SplitFileSettings } from "@ddotskit/tools/files";
import type { AdjustSettings, CompressSettings, ConvertSettings, CropSettings, ResizeSettings, TurnSettings, WatermarkSettings } from "@ddotskit/tools/image";
import type { PackSettings } from "@ddotskit/tools/website-pack";
import type { PageNumbersSettings, PicturesToPdfSettings, SplitSettings } from "@ddotskit/tools/pdf";
import type { CompareSettings, CsvToExcelSettings, ExcelToCsvSettings, UniqueSettings, ChooseColumnsSettings, CleanSettings, JoinSettings, SummarySettings, SplitTableSettings } from "@ddotskit/tools/tables";
import type { CompareJsonSettings, CompareTextSettings, EncodeSettings, FormatSettings, HashSettings, JsonToCsvSettings, ValidateSettings } from "@ddotskit/tools/data";
import type { ContrastSettings, FaviconSettings, GradientSettings, PaletteSettings, QrSettings, ScaleSettings, SocialSettings } from "@ddotskit/tools/design";
import type { Recipe } from "@ddotskit/engine";
import type { Language } from "../components/language.tsx";
import type { Slug } from "../components/tool-cards.ts";
import { formatNames } from "./format-names.ts";

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`).replace("-", "−");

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
  "format-json": ({ layout }: FormatSettings, { t }) => t.json.layouts[layout],
  "validate-json": ({ draft }: ValidateSettings, { t }) => (draft === "auto" ? t.validate.draftAuto : draft.length > 1 ? draft : `Draft ${draft}`),
  "compare-json": ({ lists, key }: CompareJsonSettings, { t }) => `${t.difference.lists}: ${lists === "key" ? `\u2068${key}\u2069` : t.difference.by.position}`,
  "json-to-csv": ({ arrays }: JsonToCsvSettings, { t }) => t.flatten.policies[arrays],
  "image-palette": ({ count, format }: PaletteSettings, { number }) => `${number(count)}, ${format.toUpperCase()}`,
  "contrast-checker": ({ text, background }: ContrastSettings) => `\u2066${text} / ${background}\u2069`,
  "favicon-generator": ({ name }: FaviconSettings) => `\u2068${name}\u2069`,
  "social-media-images": ({ sizes, format }: SocialSettings, { t }) => `${sizes.map((size) => t.social.names[size]).join(", ")}, ${formatNames[format]}`,
  "rotate-images": ({ turn, flipX, flipY }: TurnSettings, { t }) => [turn !== 0 && `\u2066${turn}°\u2069`, flipX && t.turn.flipX, flipY && t.turn.flipY].filter(Boolean).join(", ") || t.turn.none,
  "watermark-images": ({ text }: WatermarkSettings) => `\u2068${text}\u2069`,
  "file-checksums": ({ algorithm }: ChecksumSettings) => algorithm,
  "images-to-pdf": ({ paper, margin }: PicturesToPdfSettings, { t, say }) => `${paper === "fit" ? t.paper.fit : paper === "a4" ? "A4" : "Letter"}, ${say(t.paper.millimetres, { count: margin })}`,
  "number-pdf-pages": ({ place, style }: PageNumbersSettings, { t }) => `${t.places[place]}, ${t.numbers.styles[style]}`,
  "join-tables": ({ format }: JoinSettings) => format.toUpperCase(),
  "split-table": ({ column, format }: SplitTableSettings, { t }) => `${column === "" ? t.splitTable.first : `\u2068${column}\u2069`}, ${format.toUpperCase()}`,
  "choose-columns": ({ columns }: ChooseColumnsSettings, { t }) => (columns.length > 0 ? columns.map((name) => `\u2068${name}\u2069`).join(", ") : t.columns.all),
  "clean-table": ({ spaces, digits, emptyRows, emptyColumns, letters }: CleanSettings, { t }) =>
    [spaces && t.clean.spaces, digits && t.clean.digits, emptyRows && t.clean.emptyRows, emptyColumns && t.clean.emptyColumns, letters !== "keep" && t.clean.letterKinds[letters]].filter(Boolean).join(", "),
  "summary-table": ({ by, value, measures }: SummarySettings, { t }) => [...(by.length > 0 ? by : [t.splitTable.first]), ...(value === "" ? [] : [value])].map((name) => `\u2068${name}\u2069`).join(", ") + `, ${measures.map((measure) => t.summary.measures[measure]).join(", ")}`,
  "compare-text": ({ ignoreCase, ignoreSpaces }: CompareTextSettings, { t }) => [ignoreCase && t.compareText.ignoreCase, ignoreSpaces && t.compareText.ignoreSpaces].filter(Boolean).join(", ") || t.compareText.exact,
  "colour-scale": ({ colour, name, format }: ScaleSettings) => `\u2066${name}, ${colour}, ${format === "tailwind" ? "Tailwind" : format.toUpperCase()}\u2069`,
  "encode-text": ({ code, direction }: EncodeSettings, { t }) => `${t.encode[direction]}, ${t.encode.codes[code]}`,
  "qr-code": ({ colour, background }: QrSettings) => `\u2066${colour} / ${background}\u2069`,
  "adjust-images": (settings: AdjustSettings, { t }) =>
    (["brightness", "contrast", "saturation", "warmth"] as const).filter((name) => settings[name] !== 0).map((name) => `${t.adjust[name]} \u2066${signed(settings[name])}\u2069`).join(", "),
  "split-file": ({ size, unit }: SplitFileSettings, { bytes }) => bytes(size * (unit === "KB" ? 1000 : 1_000_000)),
  "hash-text": ({ form }: HashSettings) => (form === "hex" ? "Hex" : "Base64"),
  "css-gradient": ({ kind, colours }: GradientSettings, { t }) => `${t.gradient.kinds[kind]}, \u2066${colours.join(", ")}\u2069`,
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
