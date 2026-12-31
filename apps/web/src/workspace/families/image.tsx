"use client";
import { compressTool, convertTool, cropTool, resizeTool, turnTool, watermarkTool } from "@ddotskit/tools/image";
import { websitePack } from "@ddotskit/tools/website-pack";
import { familyWorkspace } from "../workspace.tsx";

export const ImageWorkspace = familyWorkspace([compressTool, convertTool, cropTool, resizeTool, turnTool, watermarkTool, websitePack]);
