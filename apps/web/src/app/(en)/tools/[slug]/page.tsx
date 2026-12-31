import type { Slug } from "../../../../components/tool-cards.ts";
import { en } from "../../../../i18n/en.ts";
import { describe } from "../../../../app/metadata.ts";
import { ToolPage, toolParams } from "../../../../app/tool-page.tsx";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = toolParams;
export async function generateMetadata({ params }: PageProps) {
  const { name, description } = en.tools[(await params).slug as Slug];
  return describe(name, description);
}
export default async function Page({ params }: PageProps) {
  return <ToolPage slug={(await params).slug as Slug} />;
}
