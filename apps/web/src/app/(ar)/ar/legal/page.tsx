import { ar } from "../../../../i18n/ar.ts";
import { Legal } from "../../../../site/legal.tsx";
import { describe } from "../../../../app/metadata.ts";

// Its text arrives with the owner's settings, so search engines would find an empty page.
export const metadata = describe("ar", undefined, ar.site.legal, ar.site.legal);
export default Legal;
