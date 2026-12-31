import { OfflinePage } from "../../../components/offline-page.tsx";
import { en } from "../../../i18n/en.ts";
import { describe } from "../../../app/metadata.ts";
import { toolCards } from "../../../app/tool-cards.ts";

export const metadata = describe("en", undefined, en.offline.pageTitle, en.offline.pageText);
export default function Page() {
  return <OfflinePage cards={toolCards} />;
}
