"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { path } from "../i18n/index.ts";
import { useLanguage } from "./language.tsx";
import { Search } from "./search.tsx";
import type { ToolCard } from "./tool-cards.ts";

function Wordmark() {
  const { t, to } = useLanguage();
  return (
    <Link prefetch={false} className="wordmark" href={to("/")} dir="ltr" aria-label={t.nav.home}>
      <i /><i /><i />ddotskit
    </Link>
  );
}

export function Shell({ cards, children }: { cards: readonly ToolCard[]; children: ReactNode }) {
  const { locale, t, to } = useLanguage();
  const pathname = usePathname();
  const page = pathname.replace(/^\/ar(?=\/|$)/, "") || "/";
  const links = (
    <>
      {([["/tools/", t.nav.tools], ["/recipes/", t.nav.recipes], ["/privacy/", t.nav.privacy], ["/settings/", t.nav.settings]] as const).map(([href, label]) => (
        <Link prefetch={false} key={href} href={to(href)} aria-current={page === href || (href === "/tools/" && page.startsWith(href)) ? "page" : undefined}>{label}</Link>
      ))}
      {/* A full page load, because the document's language and direction change. */}
      <a href={path(locale === "en" ? "ar" : "en", page)} lang={locale === "en" ? "ar" : "en"}>{t.nav.otherLanguage}</a>
    </>
  );
  return (
    <>
      <a className="skip" href="#content">{t.nav.skip}</a>
      <header className="top" data-home={page === "/" || undefined}>
        <Wordmark />
        <Search key={pathname} cards={cards} />
        <nav aria-label={t.nav.main}>{links}</nav>
        <details key={pathname} className="menu">
          <summary>{t.nav.menu}</summary>
          <nav aria-label={t.nav.main}>{links}</nav>
        </details>
      </header>
      <main id="content" tabIndex={-1}>{children}</main>
      <footer className="foot">
        <span dir="ltr">© {t.footer.company}</span>
        <a href="/licenses.txt">{t.footer.licences}</a>
      </footer>
    </>
  );
}
