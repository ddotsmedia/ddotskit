import { ar } from "../../../../i18n/ar.ts";
import { describe } from "../../../../app/metadata.ts";
import { ToolPage } from "../../../../app/tool-page.tsx";

const { name, description } = ar.tools["website-image-pack"];
export const metadata = describe("ar", "/website-image-pack/", name, description);
export default function Page() {
  return <ToolPage slug="website-image-pack" />;
}
