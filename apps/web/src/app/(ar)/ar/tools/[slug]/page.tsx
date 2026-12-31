import type { Slug } from "../../../../../components/tool-cards.ts";
import { ar } from "../../../../../i18n/ar.ts";
import { describe } from "../../../../../app/metadata.ts";
import { ToolPage, toolParams } from "../../../../../app/tool-page.tsx";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = toolParams;
export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const { name, description } = ar.tools[slug as Slug];
  return describe("ar", `/tools/${slug}/`, name, description);
}
export default async function Page({ params }: PageProps) {
  return <ToolPage slug={(await params).slug as Slug} />;
}
