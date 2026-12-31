"use client";
import { hasLegal } from "@ddotskit/site";
import { useLanguage } from "../components/language.tsx";
import { useSite } from "./site.ts";

/** Plain text from the owner: a line that starts with # is a heading, and an empty line starts a new paragraph. */
function Text({ text }: { text: string }) {
  return text.replace(/^#.*$/gm, "\n$&\n").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).map((part, index) => (part.startsWith("#") ? <h3 key={index}>{part.replace(/^#+\s*/, "")}</h3> : <p key={index}>{part}</p>));
}

export function Legal() {
  const { locale, t } = useLanguage();
  const site = useSite();
  const { company, terms } = site;
  return (
    <article className="text-page legal">
      <h1>{t.site.legal}</h1>
      {!hasLegal(site) && <p className="lead">{t.site.nothing}</p>}
      {(company.email || company.phone || company.details[locale]) && (
        <section>
          <h2>{t.site.contact}</h2>
          <p>{company.name || t.footer.company}</p>
          {company.email && <p><a href={`mailto:${company.email}`} dir="ltr">{company.email}</a></p>}
          {company.phone && <p><a href={`tel:${company.phone.replace(/[^+\d]/g, "")}`} dir="ltr">{company.phone}</a></p>}
          <Text text={company.details[locale]} />
        </section>
      )}
      {terms[locale] && (
        <section>
          <h2>{t.site.terms}</h2>
          <Text text={terms[locale]} />
        </section>
      )}
    </article>
  );
}
