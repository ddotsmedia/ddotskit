import { Catalog } from "../../../components/catalog.tsx";
import { en } from "../../../i18n/en.ts";
import { describe } from "../../../app/metadata.ts";
import { toolCards } from "../../../app/tool-cards.ts";

export const metadata = describe("en", "/tools/", en.catalog.title, en.catalog.description);
export default function Page() {
  return <Catalog cards={toolCards} />;
}
