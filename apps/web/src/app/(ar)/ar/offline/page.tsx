import { OfflinePage } from "../../../../components/offline-page.tsx";
import { ar } from "../../../../i18n/ar.ts";
import { describe } from "../../../../app/metadata.ts";
import { toolCards } from "../../../../app/tool-cards.ts";

export const metadata = describe("ar", undefined, ar.offline.pageTitle, ar.offline.pageText);
export default function Page() {
  return <OfflinePage cards={toolCards} />;
}
