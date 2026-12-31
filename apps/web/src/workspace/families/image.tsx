"use client";
import { adjustTool, compressTool, convertTool, cropTool, photoDetailsTool, resizeTool, turnTool, watermarkTool } from "@ddotskit/tools/image";
import { websitePack } from "@ddotskit/tools/website-pack";
import { familyWorkspace } from "../workspace.tsx";

export const ImageWorkspace = familyWorkspace([adjustTool, compressTool, convertTool, cropTool, photoDetailsTool, resizeTool, turnTool, watermarkTool, websitePack]);
