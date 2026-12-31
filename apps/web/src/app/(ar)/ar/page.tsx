import { Home } from "../../../components/home.tsx";
import { ar } from "../../../i18n/ar.ts";
import { describe } from "../../../app/metadata.ts";
import { toolCards } from "../../../app/tool-cards.ts";

export const metadata = describe("ar", "/", ar.home.title, ar.home.description);
export default function Page() {
  return <Home cards={toolCards} />;
}
