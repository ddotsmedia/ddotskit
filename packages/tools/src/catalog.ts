import { createRegistry } from "@ddotskit/registry";
export type { Studio } from "@ddotskit/registry";
import { compareJsonTool, compareTextTool, encodeTool, formatJsonTool, hashTool, jsonToCsvTool, tokenTool, validateJsonTool } from "./data/index.ts";
import { contrastTool, faviconTool, gradientTool, paletteTool, qrTool, scaleTool, socialTool } from "./design/index.ts";
import { checksumTool, createZipTool, duplicatesTool, extractZipTool, joinFilesTool, renameTool, splitFileTool } from "./files/index.ts";
import { adjustTool, compressTool, convertTool, cropTool, photoDetailsTool, resizeTool, turnTool, watermarkTool } from "./image/index.ts";
import { mergePdfTool, pageNumbersTool, picturesToPdfTool, protectPdfTool, reorderPdfTool, rotatePdfTool, splitPdfTool, unlockPdfTool } from "./pdf/index.ts";
import type { Tool, Workflow } from "./runtime/workflow.ts";
import { chooseColumnsTool, cleanTableTool, compareTablesTool, csvToExcelTool, excelToCsvTool, joinTablesTool, splitTableTool, summaryTableTool, uniqueRowsTool } from "./tables/index.ts";
import { websitePack } from "./website/index.ts";

/** Only tools that work and pass their contract tests are listed. Search, pages and Continue with read from here. */
export const tools = createRegistry([
  ...[resizeTool, cropTool, convertTool, compressTool, turnTool, watermarkTool, photoDetailsTool, adjustTool],
  ...[renameTool, duplicatesTool, createZipTool, extractZipTool, checksumTool, splitFileTool, joinFilesTool],
  ...[mergePdfTool, splitPdfTool, rotatePdfTool, reorderPdfTool, picturesToPdfTool, pageNumbersTool, protectPdfTool, unlockPdfTool],
  ...[csvToExcelTool, excelToCsvTool, uniqueRowsTool, compareTablesTool, joinTablesTool, splitTableTool, chooseColumnsTool, cleanTableTool, summaryTableTool],
  ...[formatJsonTool, validateJsonTool, compareJsonTool, jsonToCsvTool, encodeTool, compareTextTool, tokenTool, hashTool],
  ...[paletteTool, contrastTool, faviconTool, socialTool, qrTool, scaleTool, gradientTool],
] as unknown as Tool[]);

export const toolIds = ["I01", "I02", "I03", "I04", "I05", "I06", "I07", "I08", "F01", "F02", "F03", "F04", "F05", "F06", "F07", "P01", "P02", "P03", "P04", "P05", "P06", "P07", "P08", "T01", "T02", "T03", "T04", "T05", "T06", "T07", "T08", "T09", "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "G01", "G02", "G03", "G04", "G05", "G06", "G07"] as const;
export type ToolId = (typeof toolIds)[number];

export const workflows = [websitePack as Workflow, ...tools.all] as const;
export const workflowBySlug = (slug: string): Workflow | undefined => workflows.find((workflow) => workflow.slug === slug);
