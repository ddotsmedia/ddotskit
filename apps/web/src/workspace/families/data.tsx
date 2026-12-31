"use client";
import { compareJsonTool, compareTextTool, encodeTool, formatJsonTool, hashTool, jsonToCsvTool, tokenTool, validateJsonTool } from "@ddotskit/tools/data";
import { familyWorkspace } from "../workspace.tsx";

export const DataWorkspace = familyWorkspace([compareJsonTool, compareTextTool, encodeTool, formatJsonTool, hashTool, jsonToCsvTool, tokenTool, validateJsonTool]);
