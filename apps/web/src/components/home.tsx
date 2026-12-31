"use client";
import type { AddedFile } from "@ddotskit/tools/runtime";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChooseFiles, DropAnywhere } from "./choose-files.tsx";
import { useCards } from "../site/site.ts";
import { useLanguage } from "./language.tsx";
import { packSlug, toolPage, type ToolCard } from "./tool-cards.ts";
import { ToolGroups } from "./tool-groups.tsx";
import { ToolList } from "./tool-list.tsx";

// Demonstration A: each photograph gets one dot per width it is large enough for.
const figureRows = [[480, 20], [960, 16], [1600, 10]] as const;

export function Home({ cards: all }: { cards: readonly ToolCard[] }) {
  const cards = useCards(all);
  const { t, to } = useLanguage();
  const router = useRouter();
  const [chosen, setChosen] = useState<{ files: AddedFile[]; fitting: ToolCard[] }>();
  const choose = useCallback(
    async (files: AddedFile[]) => {
      // Loaded on demand, so the home page stays light.
      const { accepts, typeFor } = await import("@ddotskit/tools/types");
      const types = files.map(({ file }) => typeFor(file.name, file.type));
      setChosen({ files, fitting: cards.filter(({ acceptedTypes }) => types.every((type) => accepts(acceptedTypes, type))) });
    },
    [cards],
  );
  async function open({ slug }: ToolCard) {
    const { openInTool } = await import("../workspace/open-in-tool.ts");
    openInTool(slug, chosen!.files);
    router.push(to(toolPage(slug)));
  }
  return (
    <div className="home">
      <DropAnywhere onFiles={choose} />
      <div className="hero">
        {chosen ? (
          <Chosen {...chosen} onChoose={choose} onOpen={(card) => void open(card)} />
        ) : (
          <>
            <div className="hero-copy">
              <h1>{t.home.headline.map((line) => <span key={line}>{line} </span>)}</h1>
              <p>{t.home.intro}</p>
              <div className="hero-actions">
                <ChooseFiles className="primary" onFiles={choose}>{t.files.choose}</ChooseFiles>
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
              <figcaption>{cards.some(({ slug }) => slug === packSlug) ? <Link prefetch={false} href={to(toolPage(packSlug))}>{t.home.figure}</Link> : t.home.figure}</figcaption>
            </figure>
          </>
        )}
      </div>
      <section className="does">
        <h2>{t.home.toolsTitle}</h2>
        <ToolGroups cards={cards} level={3} />
      </section>
      <section className="proof">
        <h2>{t.home.proofTitle}</h2>
        <div>
          <p>{t.home.proof}</p>
          <Link prefetch={false} href={to("/privacy/#check")}>{t.home.proofLink}</Link>
        </div>
        <h2>{t.home.offlineTitle}</h2>
        <div>
          <p>{t.home.offline}</p>
          <Link prefetch={false} href={to("/settings/#offline")}>{t.home.offlineLink}</Link>
        </div>
      </section>
    </div>
  );
}

interface ChosenProps {
  files: AddedFile[];
  fitting: ToolCard[];
  onChoose: (files: AddedFile[]) => void;
  onOpen: (card: ToolCard) => void;
}

/** Offers only the tools that can open every chosen file. */
function Chosen({ files, fitting, onChoose, onOpen }: ChosenProps) {
  const { t, say, bytes } = useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [files]);
  const size = files.reduce((sum, { file }) => sum + file.size, 0);
  return (
    <div className="chosen">
      <div className="hero-copy">
        <h1 ref={heading} tabIndex={-1}>{say(t.counts.files, { count: files.length })}</h1>
        <p>{bytes(size)}. {fitting.length > 0 ? t.home.chosen : t.home.nothingFits}</p>
        <ChooseFiles onFiles={onChoose}>{t.home.chooseOthers}</ChooseFiles>
      </div>
      <ToolList cards={fitting} onOpen={onOpen} />
    </div>
  );
}
