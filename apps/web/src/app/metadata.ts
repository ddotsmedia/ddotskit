import type { Metadata } from "next";

export const describe = (title: string, description: string): Metadata => ({ title: title.startsWith("DdotsKit") ? title : `${title} | DdotsKit`, description });
