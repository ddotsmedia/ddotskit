"use client";
import { checksumTool, createZipTool, duplicatesTool, extractZipTool, renameTool } from "@ddotskit/tools/files";
import { familyWorkspace } from "../workspace.tsx";

export const FilesWorkspace = familyWorkspace([checksumTool, createZipTool, duplicatesTool, extractZipTool, renameTool]);
