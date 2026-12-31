import { Catalog } from "../../../../components/catalog.tsx";
import { ar } from "../../../../i18n/ar.ts";
import { describe } from "../../../../app/metadata.ts";
import { toolCards } from "../../../../app/tool-cards.ts";

export const metadata = describe("ar", "/tools/", ar.catalog.title, ar.catalog.description);
export default function Page() {
  return <Catalog cards={toolCards} />;
}
