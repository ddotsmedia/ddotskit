"use client";
import { mergePdfTool, pageNumbersTool, picturesToPdfTool, protectPdfTool, reorderPdfTool, rotatePdfTool, splitPdfTool, unlockPdfTool } from "@ddotskit/tools/pdf";
import { familyWorkspace } from "../workspace.tsx";

export const PdfWorkspace = familyWorkspace([mergePdfTool, pageNumbersTool, picturesToPdfTool, protectPdfTool, reorderPdfTool, rotatePdfTool, splitPdfTool, unlockPdfTool]);
