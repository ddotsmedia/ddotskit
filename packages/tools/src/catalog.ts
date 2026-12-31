import { createRegistry } from "@ddotskit/registry";
export type { Studio } from "@ddotskit/registry";
import { compareJsonTool, formatJsonTool, jsonToCsvTool, validateJsonTool } from "./data/index.ts";
import { contrastTool, faviconTool, paletteTool, socialTool } from "./design/index.ts";
import { createZipTool, duplicatesTool, extractZipTool, renameTool } from "./files/index.ts";
import { compressTool, convertTool, cropTool, resizeTool } from "./image/index.ts";
import { mergePdfTool, reorderPdfTool, rotatePdfTool, splitPdfTool } from "./pdf/index.ts";
import type { Tool, Workflow } from "./runtime/workflow.ts";
import { compareTablesTool, csvToExcelTool, excelToCsvTool, uniqueRowsTool } from "./tables/index.ts";
import { websitePack } from "./website/index.ts";

/** Only tools that work and pass their contract tests are listed. Search, pages and Continue with read from here. */
export const tools = createRegistry([
  ...[resizeTool, cropTool, convertTool, compressTool],
  ...[renameTool, duplicatesTool, createZipTool, extractZipTool],
  ...[mergePdfTool, splitPdfTool, rotatePdfTool, reorderPdfTool],
  ...[csvToExcelTool, excelToCsvTool, uniqueRowsTool, compareTablesTool],
  ...[formatJsonTool, validateJsonTool, compareJsonTool, jsonToCsvTool],
  ...[paletteTool, contrastTool, faviconTool, socialTool],
] as unknown as Tool[]);

export const toolIds = ["I01", "I02", "I03", "I04", "F01", "F02", "F03", "F04", "P01", "P02", "P03", "P04", "T01", "T02", "T03", "T04", "D01", "D02", "D03", "D04", "G01", "G02", "G03", "G04"] as const;
export type ToolId = (typeof toolIds)[number];

export const workflows = [websitePack as Workflow, ...tools.all] as const;
export const workflowBySlug = (slug: string): Workflow | undefined => workflows.find((workflow) => workflow.slug === slug);
