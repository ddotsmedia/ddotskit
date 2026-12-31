"use client";
import type { Notice } from "@ddotskit/site";
import { useLanguage } from "../components/language.tsx";

export function NoticeBar({ notice }: { notice: Notice }) {
  const { locale, t, to } = useLanguage();
  const { tone, link } = notice;
  return (
    <aside className="site-notice" data-tone={tone} aria-label={t.site.notice}>
      <p>
        <i aria-hidden="true" />
        <span dir="auto">{notice[locale]}</span>
        {link && <a href={link.startsWith("/") ? to(link) : link}>{t.site.more}</a>}
      </p>
    </aside>
  );
}
