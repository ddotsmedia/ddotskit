import type { ReactNode } from "react";
import { en } from "../../i18n/en.ts";
import { Document } from "../document.tsx";

export default function Layout({ children }: { children: ReactNode }) {
  return <Document locale="en" messages={en}>{children}</Document>;
}
