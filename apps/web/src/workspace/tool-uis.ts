import type { Slug } from "../components/tool-cards.ts";
import { CreateZipPanel, ExtractZipPanel, RenamePanel } from "./settings/file-tools.tsx";
import { ContrastPanel, FaviconPanel, PalettePanel, SocialPanel } from "./settings/design-tools.tsx";
import { CompareJsonPanel, FormatPanel, JsonTablePanel, ValidatePanel } from "./settings/json-tools.tsx";
import { CompressPanel, ConvertPanel, CropPanel, ResizePanel } from "./settings/image-tools.tsx";
import { SplitPanel } from "./settings/split-pdf.tsx";
import { ComparePanel, CsvPanel, UniquePanel, WorkbookPanel } from "./settings/table-tools.tsx";
import { WebsitePackSettings } from "./settings/website-pack.tsx";
import { toolUi, type ToolUi } from "./ui.ts";
import { CropView } from "./views/crop.tsx";
import { ContrastView, FaviconView, PaletteView, SocialView } from "./views/design.tsx";
import { CompareJsonView, DifferenceOutcome, FormatOutcome, FormatView, JsonTableView, ValidateOutcome, ValidateView } from "./views/json.tsx";
import { CreateZipView, DuplicatesView, ExtractView, RenameView } from "./views/files.tsx";
import { BoardView, SplitView } from "./views/pdf.tsx";
import { PicturesView } from "./views/pictures.tsx";
import { CompareOutcome, CompareView, CsvView, UniqueView, WorkbookView } from "./views/tables.tsx";

const pictures = { kind: "images", opens: "photographs", samples: ["dunes-dawn.jpg", "dunes-noon.jpg", "three-dots-clear.png"] } as const;
const files = { kind: "files", opens: "files", samples: ["opening-hours.txt", "opening-hours-copy.txt", "prices.csv", "dunes-dawn.jpg"] } as const;

const pdfs = { kind: "documents", opens: "pdfs", samples: ["brochure.pdf", "price-list.pdf"] } as const;
const tables = { kind: "documents", opens: "tables", samples: ["customers.csv"] } as const;
const json = { kind: "documents", opens: "json", samples: ["orders.json"] } as const;

export const toolUis: Record<Slug, ToolUi> = {
  "website-image-pack": toolUi({ ...pictures, View: PicturesView, Settings: WebsitePackSettings, archiveName: "website-images.zip", alwaysZip: true }),
  "resize-images": toolUi({ ...pictures, View: PicturesView, Settings: ResizePanel, archiveName: "resized-images.zip" }),
  "crop-images": toolUi({ ...pictures, View: CropView, Settings: CropPanel, archiveName: "cropped-images.zip" }),
  "convert-images": toolUi({ ...pictures, View: PicturesView, Settings: ConvertPanel, archiveName: "converted-images.zip" }),
  "compress-images": toolUi({ ...pictures, View: PicturesView, Settings: CompressPanel, archiveName: "compressed-images.zip" }),
  "rename-files": toolUi({ ...files, View: RenameView, Settings: RenamePanel, archiveName: "renamed-files.zip" }),
  "find-duplicate-files": toolUi({ ...files, View: DuplicatesView, archiveName: "files-without-duplicates.zip" }),
  "create-zip": toolUi({ ...files, View: CreateZipView, Settings: CreateZipPanel, archiveName: "files.zip", alwaysZip: true }),
  "extract-zip": toolUi({ ...files, opens: "archives", samples: ["sample.zip"], View: ExtractView, Settings: ExtractZipPanel, archiveName: "extracted-files.zip" }),
  "merge-pdf": toolUi({ ...pdfs, View: BoardView, archiveName: "merged-pdf.zip" }),
  "split-pdf": toolUi({ ...pdfs, samples: ["brochure.pdf"], View: SplitView, Settings: SplitPanel, archiveName: "split-pdf.zip" }),
  "rotate-pdf": toolUi({ ...pdfs, samples: ["brochure.pdf"], View: BoardView, archiveName: "rotated-pdf.zip" }),
  "reorder-pdf": toolUi({ ...pdfs, opens: "onePdf", samples: ["brochure.pdf"], View: BoardView, archiveName: "reordered-pdf.zip" }),
  "csv-to-excel": toolUi({ ...tables, opens: "csv", View: CsvView, Settings: CsvPanel, archiveName: "excel-files.zip" }),
  "excel-to-csv": toolUi({ ...tables, opens: "workbooks", samples: ["stock.xlsx"], View: WorkbookView, Settings: WorkbookPanel, archiveName: "csv-files.zip" }),
  "remove-duplicate-rows": toolUi({ ...tables, View: UniqueView, Settings: UniquePanel, archiveName: "unique-rows.zip", words: (t) => ({ row: t.tables.row, removed: t.unique.removedSheet }) }),
  "compare-tables": toolUi({
    ...tables,
    opens: "twoTables",
    samples: ["stock-january.csv", "stock-february.csv"],
    View: CompareView,
    Settings: ComparePanel,
    Outcome: CompareOutcome,
    archiveName: "comparison.zip",
    words: (t) => ({ ...t.compare.outcomes, summary: t.compare.summary, result: t.compare.result, count: t.compare.count, first: t.compare.first, second: t.compare.second, keys: t.compare.keys, column: t.compare.column, difference: t.compare.difference, file: t.results.columns.file, row: t.tables.row }),
  }),
  "format-json": toolUi({ ...json, View: FormatView, Settings: FormatPanel, Outcome: FormatOutcome, archiveName: "formatted-json.zip" }),
  "validate-json": toolUi({
    ...json,
    opens: "jsonAndSchema",
    samples: ["orders.schema.json", "orders.json"],
    View: ValidateView,
    Settings: ValidatePanel,
    Outcome: ValidateOutcome,
    archiveName: "json-checks.zip",
    words: (t) => ({ result: t.compare.result, location: t.validate.where, line: t.validate.line, column: t.validate.column, rule: t.validate.rule, expected: t.validate.expected, valid: t.validate.valid, invalid: t.validate.invalid }),
  }),
  "compare-json": toolUi({
    ...json,
    opens: "twoJson",
    samples: ["settings-old.json", "settings-new.json"],
    View: CompareJsonView,
    Settings: CompareJsonPanel,
    Outcome: DifferenceOutcome,
    archiveName: "json-differences.zip",
    words: (t) => ({ ...t.difference.kinds, result: t.compare.result, path: t.validate.where, firstType: t.difference.firstType, secondType: t.difference.secondType, first: t.compare.first, second: t.compare.second }),
  }),
  "json-to-csv": toolUi({ ...json, View: JsonTableView, Settings: JsonTablePanel, archiveName: "csv-files.zip" }),
  "image-palette": toolUi({ kind: "documents", opens: "photographs", samples: ["dunes-dawn.jpg", "three-dots-clear.png"], View: PaletteView, Settings: PalettePanel, archiveName: "palettes.zip" }),
  "contrast-checker": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: ContrastView, Settings: ContrastPanel, archiveName: "" }),
  "favicon-generator": toolUi({ kind: "documents", opens: "onePicture", samples: ["three-dots-clear.png"], View: FaviconView, Settings: FaviconPanel, archiveName: "favicon.zip", alwaysZip: true }),
  "social-media-images": toolUi({ ...pictures, samples: ["dunes-dawn.jpg", "dunes-noon.jpg"], View: SocialView, Settings: SocialPanel, archiveName: "social-media-images.zip" }),
};
