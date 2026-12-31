import { en } from "../../../i18n/en.ts";
import { describe } from "../../../app/metadata.ts";
import { ToolPage } from "../../../app/tool-page.tsx";

const { name, description } = en.tools["website-image-pack"];
export const metadata = describe("en", "/website-image-pack/", name, description);
export default function Page() {
  return <ToolPage slug="website-image-pack" />;
}
