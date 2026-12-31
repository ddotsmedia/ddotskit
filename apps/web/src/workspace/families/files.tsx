"use client";
import { checksumTool, createZipTool, duplicatesTool, extractZipTool, joinFilesTool, renameTool, splitFileTool } from "@ddotskit/tools/files";
import { familyWorkspace } from "../workspace.tsx";

export const FilesWorkspace = familyWorkspace([checksumTool, createZipTool, duplicatesTool, extractZipTool, joinFilesTool, renameTool, splitFileTool]);
