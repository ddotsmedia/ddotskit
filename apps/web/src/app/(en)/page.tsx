import { Home } from "../../components/home.tsx";
import { en } from "../../i18n/en.ts";
import { describe } from "../../app/metadata.ts";
import { toolCards } from "../../app/tool-cards.ts";

export const metadata = describe("en", "/", en.home.title, en.home.description);
export default function Page() {
  return <Home cards={toolCards} />;
}
