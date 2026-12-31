import { createRegistry } from "@ddotskit/registry";
export type { Studio } from "@ddotskit/registry";
import { compareJsonTool, encodeTool, formatJsonTool, jsonToCsvTool, validateJsonTool } from "./data/index.ts";
import { contrastTool, faviconTool, paletteTool, qrTool, socialTool } from "./design/index.ts";
import { checksumTool, createZipTool, duplicatesTool, extractZipTool, renameTool } from "./files/index.ts";
import { compressTool, convertTool, cropTool, resizeTool, turnTool, watermarkTool } from "./image/index.ts";
import { mergePdfTool, pageNumbersTool, picturesToPdfTool, protectPdfTool, reorderPdfTool, rotatePdfTool, splitPdfTool, unlockPdfTool } from "./pdf/index.ts";
import type { Tool, Workflow } from "./runtime/workflow.ts";
import { chooseColumnsTool, compareTablesTool, csvToExcelTool, excelToCsvTool, joinTablesTool, splitTableTool, uniqueRowsTool } from "./tables/index.ts";
import { websitePack } from "./website/index.ts";

/** Only tools that work and pass their contract tests are listed. Search, pages and Continue with read from here. */
export const tools = createRegistry([
  ...[resizeTool, cropTool, convertTool, compressTool, turnTool, watermarkTool],
  ...[renameTool, duplicatesTool, createZipTool, extractZipTool, checksumTool],
  ...[mergePdfTool, splitPdfTool, rotatePdfTool, reorderPdfTool, picturesToPdfTool, pageNumbersTool, protectPdfTool, unlockPdfTool],
  ...[csvToExcelTool, excelToCsvTool, uniqueRowsTool, compareTablesTool, joinTablesTool, splitTableTool, chooseColumnsTool],
  ...[formatJsonTool, validateJsonTool, compareJsonTool, jsonToCsvTool, encodeTool],
  ...[paletteTool, contrastTool, faviconTool, socialTool, qrTool],
] as unknown as Tool[]);

export const toolIds = ["I01", "I02", "I03", "I04", "I05", "I06", "F01", "F02", "F03", "F04", "F05", "P01", "P02", "P03", "P04", "P05", "P06", "P07", "P08", "T01", "T02", "T03", "T04", "T05", "T06", "T07", "D01", "D02", "D03", "D04", "D05", "G01", "G02", "G03", "G04", "G05"] as const;
export type ToolId = (typeof toolIds)[number];

export const workflows = [websitePack as Workflow, ...tools.all] as const;
export const workflowBySlug = (slug: string): Workflow | undefined => workflows.find((workflow) => workflow.slug === slug);
