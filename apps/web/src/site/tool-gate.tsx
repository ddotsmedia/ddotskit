"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLanguage } from "../components/language.tsx";
import type { Slug } from "../components/tool-cards.ts";
import { useSite } from "./site.ts";

/** Stands in for a tool that the owner has switched off. */
export function ToolGate({ slug, children }: { slug: Slug; children: ReactNode }) {
  const { t, to } = useLanguage();
  if (!useSite().off.includes(slug)) return children;
  return (
    <div className="text-page">
      <h1>{t.tools[slug].name}</h1>
      <p className="lead">{t.site.off}</p>
      <Link prefetch={false} className="button" href={to("/tools/")}>{t.home.allTools}</Link>
    </div>
  );
}
