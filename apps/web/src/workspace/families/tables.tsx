"use client";
import { chooseColumnsTool, cleanTableTool, compareTablesTool, csvToExcelTool, excelToCsvTool, joinTablesTool, splitTableTool, summaryTableTool, uniqueRowsTool } from "@ddotskit/tools/tables";
import { familyWorkspace } from "../workspace.tsx";

export const TablesWorkspace = familyWorkspace([chooseColumnsTool, cleanTableTool, compareTablesTool, csvToExcelTool, excelToCsvTool, joinTablesTool, splitTableTool, summaryTableTool, uniqueRowsTool]);
