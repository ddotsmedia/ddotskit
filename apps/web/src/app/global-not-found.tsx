import { ar } from "../i18n/ar.ts";
import { en } from "../i18n/en.ts";
import { Document } from "./document.tsx";
import { describe } from "./metadata.ts";

export const metadata = describe("en", undefined, en.notFound.title, en.notFound.text);

// One file answers for every address, so it speaks both languages.
export default function NotFound() {
  return (
    <Document locale="en" messages={en}>
      <div className="text-page">
        <h1>{en.notFound.title}</h1>
        <p className="lead">{en.notFound.text}</p>
        <a className="button" href="/">{en.notFound.home}</a>
        <div lang="ar" dir="rtl">
          <h2>{ar.notFound.title}</h2>
          <p>{ar.notFound.text}</p>
          <a className="button" href="/ar/">{ar.notFound.home}</a>
        </div>
      </div>
    </Document>
  );
}
