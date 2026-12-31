"use client";
import dynamic from "next/dynamic";
import type { Studio } from "../components/tool-cards.ts";
import type { WorkspaceProps } from "./workspace.tsx";

// A page loads the tools of its own studio only. The list of all tools is loaded when files move on to another one.
const ImageWorkspace = dynamic(() => import("./families/image.tsx").then((family) => family.ImageWorkspace));
const FilesWorkspace = dynamic(() => import("./families/files.tsx").then((family) => family.FilesWorkspace));
const PdfWorkspace = dynamic(() => import("./families/pdf.tsx").then((family) => family.PdfWorkspace));
const TablesWorkspace = dynamic(() => import("./families/tables.tsx").then((family) => family.TablesWorkspace));
const DataWorkspace = dynamic(() => import("./families/data.tsx").then((family) => family.DataWorkspace));
const DesignWorkspace = dynamic(() => import("./families/design.tsx").then((family) => family.DesignWorkspace));

const families = { image: ImageWorkspace, files: FilesWorkspace, pdf: PdfWorkspace, tables: TablesWorkspace, developer: DataWorkspace, design: DesignWorkspace } satisfies Record<Studio, unknown>;

export function ToolWorkspace({ studio, slug }: WorkspaceProps & { studio: Studio }) {
  const Family = families[studio];
  return <Family slug={slug} />;
}
