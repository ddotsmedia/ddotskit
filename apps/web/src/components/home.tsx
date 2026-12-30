"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { ChooseFiles, DropAnywhere } from "./choose-files.tsx";
import { useLanguage } from "./language.tsx";

// Demonstration A: each photograph gets one dot per width it is large enough for.
const figureRows = [[480, 20], [960, 16], [1600, 10]] as const;

export function Home() {
  const { t, to } = useLanguage();
  const router = useRouter();
  const open = useCallback(
    async (files: File[]) => {
      // Loaded on demand, so the home page stays light.
      const { getPackSession } = await import("../workspace/session.ts");
      void getPackSession().add(files);
      router.push(to("/website-image-pack/"));
    },
    [router, to],
  );
  return (
    <div className="home">
      <DropAnywhere onFiles={open} />
      <div className="hero">
        <div className="hero-copy">
          <h1>{t.home.headline.map((line) => <span key={line}>{line} </span>)}</h1>
          <p>{t.home.intro}</p>
          <div className="hero-actions">
            <ChooseFiles className="primary" onFiles={open}>{t.files.choose}</ChooseFiles>
            <span>{t.home.drop}</span>
          </div>
        </div>
        <figure className="fanout">
          <div aria-hidden="true">
            {figureRows.map(([width, count], row) => (
              <div key={width} data-size={row + 1}>
                <small dir="ltr">{width} px</small>
                <span>{Array.from({ length: count }, (_, dot) => <i key={dot} style={{ animationDelay: `${dot * 22 + row * 160}ms` }} />)}</span>
              </div>
            ))}
          </div>
          <figcaption>{t.home.figure}</figcaption>
        </figure>
      </div>
      <section className="does">
        <h2>{t.home.packTitle}</h2>
        <ol>
          {t.home.steps.map(({ name, text }) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}
        </ol>
        <Link prefetch={false} className="button" href={to("/website-image-pack/")}>{t.home.openPack}</Link>
      </section>
      <section className="proof">
        <h2>{t.home.proofTitle}</h2>
        <div>
          <p>{t.home.proof}</p>
          <Link prefetch={false} href={to("/privacy/#check")}>{t.home.proofLink}</Link>
        </div>
      </section>
    </div>
  );
}
