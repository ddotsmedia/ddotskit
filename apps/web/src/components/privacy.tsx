"use client";
import { useLanguage } from "./language.tsx";

export function Privacy() {
  const { t } = useLanguage();
  const { title, lead, sections, checkTitle, checks } = t.privacy;
  return (
    <article className="text-page">
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      {sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          {section.text.map((text) => <p key={text}>{text}</p>)}
        </section>
      ))}
      <section id="check">
        <h2>{checkTitle}</h2>
        <ol>{checks.map((check) => <li key={check}>{check}</li>)}</ol>
      </section>
    </article>
  );
}
