import type { ReactNode } from "react";
import { ar } from "../../../i18n/ar.ts";
import { Document } from "../../document.tsx";

export default function Layout({ children }: { children: ReactNode }) {
  return <Document locale="ar" messages={ar}>{children}</Document>;
}
