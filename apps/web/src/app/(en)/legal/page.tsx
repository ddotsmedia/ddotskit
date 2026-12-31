import { en } from "../../../i18n/en.ts";
import { Legal } from "../../../site/legal.tsx";
import { describe } from "../../../app/metadata.ts";

// Its text arrives with the owner's settings, so search engines would find an empty page.
export const metadata = describe("en", undefined, en.site.legal, en.site.legal);
export default Legal;
