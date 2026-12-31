import dynamic from "next/dynamic";
import type { ComponentType, ReactNode } from "react";
import type { Slug } from "../components/tool-cards.ts";
import type { Messages } from "../i18n/en.ts";
import { toolUi, type ToolUi } from "./ui.ts";

const part = <Props,>(component: ComponentType<Props>) => component as (props: Props) => ReactNode;

// Every page loads only the parts of its own tool, so more tools do not make any page slower.
const CreateZipPanel = part(dynamic(() => import("./settings/file-tools.tsx").then((part) => part.CreateZipPanel)));
const ExtractZipPanel = part(dynamic(() => import("./settings/file-tools.tsx").then((part) => part.ExtractZipPanel)));
const RenamePanel = part(dynamic(() => import("./settings/file-tools.tsx").then((part) => part.RenamePanel)));
const ContrastPanel = part(dynamic(() => import("./settings/design-tools.tsx").then((part) => part.ContrastPanel)));
const FaviconPanel = part(dynamic(() => import("./settings/design-tools.tsx").then((part) => part.FaviconPanel)));
const PalettePanel = part(dynamic(() => import("./settings/design-tools.tsx").then((part) => part.PalettePanel)));
const SocialPanel = part(dynamic(() => import("./settings/design-tools.tsx").then((part) => part.SocialPanel)));
const CompareJsonPanel = part(dynamic(() => import("./settings/json-tools.tsx").then((part) => part.CompareJsonPanel)));
const FormatPanel = part(dynamic(() => import("./settings/json-tools.tsx").then((part) => part.FormatPanel)));
const JsonTablePanel = part(dynamic(() => import("./settings/json-tools.tsx").then((part) => part.JsonTablePanel)));
const ValidatePanel = part(dynamic(() => import("./settings/json-tools.tsx").then((part) => part.ValidatePanel)));
const CompressPanel = part(dynamic(() => import("./settings/image-tools.tsx").then((part) => part.CompressPanel)));
const ConvertPanel = part(dynamic(() => import("./settings/image-tools.tsx").then((part) => part.ConvertPanel)));
const CropPanel = part(dynamic(() => import("./settings/image-tools.tsx").then((part) => part.CropPanel)));
const ResizePanel = part(dynamic(() => import("./settings/image-tools.tsx").then((part) => part.ResizePanel)));
const TurnPanel = part(dynamic(() => import("./settings/more-image-tools.tsx").then((part) => part.TurnPanel)));
const WatermarkPanel = part(dynamic(() => import("./settings/more-image-tools.tsx").then((part) => part.WatermarkPanel)));
const SplitPanel = part(dynamic(() => import("./settings/split-pdf.tsx").then((part) => part.SplitPanel)));
const NumbersPanel = part(dynamic(() => import("./settings/more-pdf-tools.tsx").then((part) => part.NumbersPanel)));
const PaperPanel = part(dynamic(() => import("./settings/more-pdf-tools.tsx").then((part) => part.PaperPanel)));
const ComparePanel = part(dynamic(() => import("./settings/table-tools.tsx").then((part) => part.ComparePanel)));
const CsvPanel = part(dynamic(() => import("./settings/table-tools.tsx").then((part) => part.CsvPanel)));
const UniquePanel = part(dynamic(() => import("./settings/table-tools.tsx").then((part) => part.UniquePanel)));
const WorkbookPanel = part(dynamic(() => import("./settings/table-tools.tsx").then((part) => part.WorkbookPanel)));
const ChooseColumnsPanel = part(dynamic(() => import("./settings/more-table-tools.tsx").then((part) => part.ChooseColumnsPanel)));
const JoinPanel = part(dynamic(() => import("./settings/more-table-tools.tsx").then((part) => part.JoinPanel)));
const SplitTablePanel = part(dynamic(() => import("./settings/more-table-tools.tsx").then((part) => part.SplitTablePanel)));
const ChecksumPanel = part(dynamic(() => import("./settings/standalone.tsx").then((part) => part.ChecksumPanel)));
const EncodePanel = part(dynamic(() => import("./settings/standalone.tsx").then((part) => part.EncodePanel)));
const QrPanel = part(dynamic(() => import("./settings/standalone.tsx").then((part) => part.QrPanel)));
const WebsitePackSettings = part(dynamic(() => import("./settings/website-pack.tsx").then((part) => part.WebsitePackSettings)));
const CropView = part(dynamic(() => import("./views/crop.tsx").then((part) => part.CropView)));
const ContrastView = part(dynamic(() => import("./views/design.tsx").then((part) => part.ContrastView)));
const FaviconView = part(dynamic(() => import("./views/design.tsx").then((part) => part.FaviconView)));
const PaletteView = part(dynamic(() => import("./views/design.tsx").then((part) => part.PaletteView)));
const SocialView = part(dynamic(() => import("./views/design.tsx").then((part) => part.SocialView)));
const CompareJsonView = part(dynamic(() => import("./views/json.tsx").then((part) => part.CompareJsonView)));
const DifferenceOutcome = part(dynamic(() => import("./views/json.tsx").then((part) => part.DifferenceOutcome)));
const FormatOutcome = part(dynamic(() => import("./views/json.tsx").then((part) => part.FormatOutcome)));
const FormatView = part(dynamic(() => import("./views/json.tsx").then((part) => part.FormatView)));
const JsonTableView = part(dynamic(() => import("./views/json.tsx").then((part) => part.JsonTableView)));
const ValidateOutcome = part(dynamic(() => import("./views/json.tsx").then((part) => part.ValidateOutcome)));
const ValidateView = part(dynamic(() => import("./views/json.tsx").then((part) => part.ValidateView)));
const CreateZipView = part(dynamic(() => import("./views/files.tsx").then((part) => part.CreateZipView)));
const DuplicatesView = part(dynamic(() => import("./views/files.tsx").then((part) => part.DuplicatesView)));
const ExtractView = part(dynamic(() => import("./views/files.tsx").then((part) => part.ExtractView)));
const RenameView = part(dynamic(() => import("./views/files.tsx").then((part) => part.RenameView)));
const ChecksumView = part(dynamic(() => import("./views/checksums.tsx").then((part) => part.ChecksumView)));
const BoardView = part(dynamic(() => import("./views/pdf.tsx").then((part) => part.BoardView)));
const SplitView = part(dynamic(() => import("./views/pdf.tsx").then((part) => part.SplitView)));
const NumbersView = part(dynamic(() => import("./views/more-pdf.tsx").then((part) => part.NumbersView)));
const PicturesToPdfView = part(dynamic(() => import("./views/more-pdf.tsx").then((part) => part.PicturesToPdfView)));
const ProtectView = part(dynamic(() => import("./views/more-pdf.tsx").then((part) => part.ProtectView)));
const UnlockView = part(dynamic(() => import("./views/more-pdf.tsx").then((part) => part.UnlockView)));
const PicturesView = part(dynamic(() => import("./views/pictures.tsx").then((part) => part.PicturesView)));
const TurnView = part(dynamic(() => import("./views/more-images.tsx").then((part) => part.TurnView)));
const WatermarkView = part(dynamic(() => import("./views/more-images.tsx").then((part) => part.WatermarkView)));
const CompareOutcome = part(dynamic(() => import("./views/tables.tsx").then((part) => part.CompareOutcome)));
const CompareView = part(dynamic(() => import("./views/tables.tsx").then((part) => part.CompareView)));
const CsvView = part(dynamic(() => import("./views/tables.tsx").then((part) => part.CsvView)));
const UniqueView = part(dynamic(() => import("./views/tables.tsx").then((part) => part.UniqueView)));
const WorkbookView = part(dynamic(() => import("./views/tables.tsx").then((part) => part.WorkbookView)));
const ChooseColumnsView = part(dynamic(() => import("./views/more-tables.tsx").then((part) => part.ChooseColumnsView)));
const JoinView = part(dynamic(() => import("./views/more-tables.tsx").then((part) => part.JoinView)));
const SplitTableView = part(dynamic(() => import("./views/more-tables.tsx").then((part) => part.SplitTableView)));
const EncodeView = part(dynamic(() => import("./views/standalone.tsx").then((part) => part.EncodeView)));
const QrView = part(dynamic(() => import("./views/standalone.tsx").then((part) => part.QrView)));

const CleanPanel = part(dynamic(() => import("./settings/more-table-tools.tsx").then((part) => part.CleanPanel)));
const SummaryPanel = part(dynamic(() => import("./settings/more-table-tools.tsx").then((part) => part.SummaryPanel)));
const CompareTextPanel = part(dynamic(() => import("./settings/texts.tsx").then((part) => part.CompareTextPanel)));
const ScalePanel = part(dynamic(() => import("./settings/texts.tsx").then((part) => part.ScalePanel)));
const CleanView = part(dynamic(() => import("./views/more-tables.tsx").then((part) => part.CleanView)));
const SummaryView = part(dynamic(() => import("./views/more-tables.tsx").then((part) => part.SummaryView)));
const CompareTextView = part(dynamic(() => import("./views/texts.tsx").then((part) => part.CompareTextView)));
const TokenView = part(dynamic(() => import("./views/texts.tsx").then((part) => part.TokenView)));
const ScaleView = part(dynamic(() => import("./views/scale.tsx").then((part) => part.ScaleView)));

const DetailsView = part(dynamic(() => import("./views/photo-details.tsx").then((part) => part.DetailsView)));
const AdjustView = part(dynamic(() => import("./views/more-images.tsx").then((part) => part.AdjustView)));
const AdjustPanel = part(dynamic(() => import("./settings/more-image-tools.tsx").then((part) => part.AdjustPanel)));
const SplitFileView = part(dynamic(() => import("./views/parts.tsx").then((part) => part.SplitFileView)));
const JoinFilesView = part(dynamic(() => import("./views/parts.tsx").then((part) => part.JoinFilesView)));
const SplitFilePanel = part(dynamic(() => import("./settings/standalone.tsx").then((part) => part.SplitFilePanel)));
const HashView = part(dynamic(() => import("./views/hash.tsx").then((part) => part.HashView)));
const HashPanel = part(dynamic(() => import("./settings/texts.tsx").then((part) => part.HashPanel)));
const GradientView = part(dynamic(() => import("./views/gradient.tsx").then((part) => part.GradientView)));
const GradientPanel = part(dynamic(() => import("./settings/gradient.tsx").then((part) => part.GradientPanel)));

const pictures = { kind: "images", opens: "photographs", samples: ["dunes-dawn.jpg", "dunes-noon.jpg", "three-dots-clear.png"] } as const;
const files = { kind: "files", opens: "files", samples: ["opening-hours.txt", "opening-hours-copy.txt", "prices.csv", "dunes-dawn.jpg"] } as const;

const pdfs = { kind: "documents", opens: "pdfs", samples: ["brochure.pdf", "price-list.pdf"] } as const;
const tables = { kind: "documents", opens: "tables", samples: ["customers.csv"] } as const;
const json = { kind: "documents", opens: "json", samples: ["orders.json"] } as const;

/** Names that end up inside finished tables. */
const tableWords = (t: Messages) => ({ joined: t.join.sheet, file: t.results.columns.file, empty: t.splitTable.empty });

export const toolUis: Record<Slug, ToolUi> = {
  "website-image-pack": toolUi({ ...pictures, View: PicturesView, load: () => import("./views/pictures.tsx"), Settings: WebsitePackSettings, archiveName: "website-images.zip", alwaysZip: true }),
  "resize-images": toolUi({ ...pictures, View: PicturesView, load: () => import("./views/pictures.tsx"), Settings: ResizePanel, archiveName: "resized-images.zip" }),
  "crop-images": toolUi({ ...pictures, View: CropView, load: () => import("./views/crop.tsx"), Settings: CropPanel, archiveName: "cropped-images.zip" }),
  "convert-images": toolUi({ ...pictures, View: PicturesView, load: () => import("./views/pictures.tsx"), Settings: ConvertPanel, archiveName: "converted-images.zip" }),
  "compress-images": toolUi({ ...pictures, View: PicturesView, load: () => import("./views/pictures.tsx"), Settings: CompressPanel, archiveName: "compressed-images.zip" }),
  "rotate-images": toolUi({ ...pictures, View: TurnView, load: () => import("./views/more-images.tsx"), Settings: TurnPanel, archiveName: "rotated-images.zip" }),
  "watermark-images": toolUi({ ...pictures, samples: ["dunes-dawn.jpg", "dunes-noon.jpg"], View: WatermarkView, load: () => import("./views/more-images.tsx"), Settings: WatermarkPanel, archiveName: "watermarked-images.zip" }),
  "photo-details": toolUi({ kind: "documents", opens: "photographs", samples: ["photo-with-details.jpg", "three-dots-clear.png"], fixed: true, View: DetailsView, load: () => import("./views/photo-details.tsx"), archiveName: "images-without-details.zip" }),
  "adjust-images": toolUi({ ...pictures, samples: ["dunes-dawn.jpg", "dunes-noon.jpg"], View: AdjustView, load: () => import("./views/more-images.tsx"), Settings: AdjustPanel, archiveName: "adjusted-images.zip" }),
  "rename-files": toolUi({ ...files, View: RenameView, load: () => import("./views/files.tsx"), Settings: RenamePanel, archiveName: "renamed-files.zip" }),
  "find-duplicate-files": toolUi({ ...files, View: DuplicatesView, load: () => import("./views/files.tsx"), archiveName: "files-without-duplicates.zip" }),
  "create-zip": toolUi({ ...files, View: CreateZipView, load: () => import("./views/files.tsx"), Settings: CreateZipPanel, archiveName: "files.zip", alwaysZip: true }),
  "extract-zip": toolUi({ ...files, opens: "archives", samples: ["sample.zip"], View: ExtractView, load: () => import("./views/files.tsx"), Settings: ExtractZipPanel, archiveName: "extracted-files.zip" }),
  "file-checksums": toolUi({ ...files, kind: "documents", View: ChecksumView, load: () => import("./views/checksums.tsx"), Settings: ChecksumPanel, archiveName: "checksums.zip" }),
  "split-file": toolUi({ ...files, kind: "documents", samples: ["dunes-noon.jpg"], View: SplitFileView, load: () => import("./views/parts.tsx"), Settings: SplitFilePanel, archiveName: "parts.zip" }),
  "join-files": toolUi({ ...files, kind: "documents", samples: ["prices.csv.002", "prices.csv.001"], fixed: true, View: JoinFilesView, load: () => import("./views/parts.tsx"), archiveName: "joined-files.zip" }),
  "merge-pdf": toolUi({ ...pdfs, View: BoardView, load: () => import("./views/pdf.tsx"), archiveName: "merged-pdf.zip" }),
  "split-pdf": toolUi({ ...pdfs, samples: ["brochure.pdf"], View: SplitView, load: () => import("./views/pdf.tsx"), Settings: SplitPanel, archiveName: "split-pdf.zip" }),
  "rotate-pdf": toolUi({ ...pdfs, samples: ["brochure.pdf"], View: BoardView, load: () => import("./views/pdf.tsx"), archiveName: "rotated-pdf.zip" }),
  "reorder-pdf": toolUi({ ...pdfs, opens: "onePdf", samples: ["brochure.pdf"], View: BoardView, load: () => import("./views/pdf.tsx"), archiveName: "reordered-pdf.zip" }),
  "images-to-pdf": toolUi({ kind: "documents", opens: "photographs", samples: ["dunes-dawn.jpg", "dunes-noon.jpg", "three-dots-clear.png"], View: PicturesToPdfView, load: () => import("./views/more-pdf.tsx"), Settings: PaperPanel, archiveName: "pdf-files.zip" }),
  "number-pdf-pages": toolUi({ ...pdfs, samples: ["brochure.pdf"], View: NumbersView, load: () => import("./views/more-pdf.tsx"), Settings: NumbersPanel, archiveName: "numbered-pdf.zip" }),
  "protect-pdf": toolUi({ ...pdfs, samples: ["brochure.pdf"], fixed: true, View: ProtectView, load: () => import("./views/more-pdf.tsx"), archiveName: "protected-pdf.zip" }),
  "remove-pdf-password": toolUi({ ...pdfs, samples: ["password-is-dots.pdf"], fixed: true, View: UnlockView, load: () => import("./views/more-pdf.tsx"), archiveName: "unlocked-pdf.zip" }),
  "csv-to-excel": toolUi({ ...tables, opens: "csv", View: CsvView, load: () => import("./views/tables.tsx"), Settings: CsvPanel, archiveName: "excel-files.zip" }),
  "excel-to-csv": toolUi({ ...tables, opens: "workbooks", samples: ["stock.xlsx"], View: WorkbookView, load: () => import("./views/tables.tsx"), Settings: WorkbookPanel, archiveName: "csv-files.zip" }),
  "remove-duplicate-rows": toolUi({ ...tables, View: UniqueView, load: () => import("./views/tables.tsx"), Settings: UniquePanel, archiveName: "unique-rows.zip", words: (t) => ({ row: t.tables.row, removed: t.unique.removedSheet }) }),
  "compare-tables": toolUi({
    ...tables,
    opens: "twoTables",
    samples: ["stock-january.csv", "stock-february.csv"],
    View: CompareView, load: () => import("./views/tables.tsx"),
    Settings: ComparePanel,
    Outcome: CompareOutcome,
    archiveName: "comparison.zip",
    words: (t) => ({ ...t.compare.outcomes, summary: t.compare.summary, result: t.compare.result, count: t.compare.count, first: t.compare.first, second: t.compare.second, keys: t.compare.keys, column: t.compare.column, difference: t.compare.difference, file: t.results.columns.file, row: t.tables.row }),
  }),
  "join-tables": toolUi({ ...tables, samples: ["stock-january.csv", "stock-february.csv"], View: JoinView, load: () => import("./views/more-tables.tsx"), Settings: JoinPanel, archiveName: "joined-tables.zip", words: tableWords }),
  "split-table": toolUi({ ...tables, samples: ["deliveries.csv"], View: SplitTableView, load: () => import("./views/more-tables.tsx"), Settings: SplitTablePanel, archiveName: "split-table.zip", words: tableWords }),
  "choose-columns": toolUi({ ...tables, View: ChooseColumnsView, load: () => import("./views/more-tables.tsx"), Settings: ChooseColumnsPanel, archiveName: "chosen-columns.zip" }),
  "clean-table": toolUi({ ...tables, samples: ["contacts.csv"], View: CleanView, load: () => import("./views/more-tables.tsx"), Settings: CleanPanel, archiveName: "clean-tables.zip" }),
  "summary-table": toolUi({ ...tables, samples: ["deliveries.csv"], View: SummaryView, load: () => import("./views/more-tables.tsx"), Settings: SummaryPanel, archiveName: "summaries.zip", words: (t) => ({ ...t.summary.measures, summary: t.summary.sheet }) }),
  "format-json": toolUi({ ...json, View: FormatView, load: () => import("./views/json.tsx"), Settings: FormatPanel, Outcome: FormatOutcome, archiveName: "formatted-json.zip" }),
  "validate-json": toolUi({
    ...json,
    opens: "jsonAndSchema",
    samples: ["orders.schema.json", "orders.json"],
    View: ValidateView, load: () => import("./views/json.tsx"),
    Settings: ValidatePanel,
    Outcome: ValidateOutcome,
    archiveName: "json-checks.zip",
    words: (t) => ({ result: t.compare.result, location: t.validate.where, line: t.validate.line, column: t.validate.column, rule: t.validate.rule, expected: t.validate.expected, valid: t.validate.valid, invalid: t.validate.invalid }),
  }),
  "compare-json": toolUi({
    ...json,
    opens: "twoJson",
    samples: ["settings-old.json", "settings-new.json"],
    View: CompareJsonView, load: () => import("./views/json.tsx"),
    Settings: CompareJsonPanel,
    Outcome: DifferenceOutcome,
    archiveName: "json-differences.zip",
    words: (t) => ({ ...t.difference.kinds, result: t.compare.result, path: t.validate.where, firstType: t.difference.firstType, secondType: t.difference.secondType, first: t.compare.first, second: t.compare.second }),
  }),
  "json-to-csv": toolUi({ ...json, View: JsonTableView, load: () => import("./views/json.tsx"), Settings: JsonTablePanel, archiveName: "csv-files.zip" }),
  "encode-text": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: EncodeView, load: () => import("./views/standalone.tsx"), Settings: EncodePanel, archiveName: "" }),
  "compare-text": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: CompareTextView, load: () => import("./views/texts.tsx"), Settings: CompareTextPanel, archiveName: "" }),
  "decode-token": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, fixed: true, View: TokenView, load: () => import("./views/texts.tsx"), archiveName: "" }),
  "hash-text": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: HashView, load: () => import("./views/hash.tsx"), Settings: HashPanel, archiveName: "" }),
  "image-palette": toolUi({ kind: "documents", opens: "photographs", samples: ["dunes-dawn.jpg", "three-dots-clear.png"], View: PaletteView, load: () => import("./views/design.tsx"), Settings: PalettePanel, archiveName: "palettes.zip" }),
  "contrast-checker": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: ContrastView, load: () => import("./views/design.tsx"), Settings: ContrastPanel, archiveName: "" }),
  "favicon-generator": toolUi({ kind: "documents", opens: "onePicture", samples: ["three-dots-clear.png"], View: FaviconView, load: () => import("./views/design.tsx"), Settings: FaviconPanel, archiveName: "favicon.zip", alwaysZip: true }),
  "social-media-images": toolUi({ ...pictures, samples: ["dunes-dawn.jpg", "dunes-noon.jpg"], View: SocialView, load: () => import("./views/design.tsx"), Settings: SocialPanel, archiveName: "social-media-images.zip" }),
  "qr-code": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: QrView, load: () => import("./views/standalone.tsx"), Settings: QrPanel, archiveName: "" }),
  "colour-scale": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: ScaleView, load: () => import("./views/scale.tsx"), Settings: ScalePanel, archiveName: "" }),
  "css-gradient": toolUi({ kind: "documents", opens: "files", samples: [], standalone: true, View: GradientView, load: () => import("./views/gradient.tsx"), Settings: GradientPanel, archiveName: "" }),
};
