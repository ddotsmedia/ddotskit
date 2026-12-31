"use client";
import type { Metadata, PhotoDetailsSettings } from "@ddotskit/tools/image";
import type { Source } from "@ddotskit/tools/runtime";
import { useLanguage } from "../../components/language.tsx";
import { CopyButton } from "../copy-button.tsx";
import type { PanelProps } from "../ui.ts";
import { useObjectUrl } from "../use-object-url.ts";
import { FileBar, RemoveButton, useShownItems } from "./file-bar.tsx";

const facts = ["taken", "camera", "lens", "serial", "software", "author", "copyright", "description"] as const satisfies (keyof Metadata)[];
const placeText = ({ latitude, longitude }: NonNullable<Metadata["place"]>) => `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

export function DetailsView({ session, state, running }: PanelProps<PhotoDetailsSettings>) {
  const { t, say } = useLanguage();
  const ready = state.sources.filter((source) => source.state === "ready" && source.facts?.notes);
  const placed = ready.filter(({ facts: own }) => own!.notes!.place).length;
  const { items, more } = useShownItems(ready, 24);
  return (
    <section className="listing panel">
      <FileBar session={session as never} state={state} running={running}>{say(t.counts.images, { count: ready.length })}</FileBar>
      {placed > 0 && <p className="warning" role="status">{say(t.details.placed, { count: placed })}</p>}
      <ul className="details">
        {items.map((source) => <Picture key={source.id} source={source} notes={source.facts!.notes!} disabled={running} onRemove={() => session.remove([source.id])} />)}
      </ul>
      {more}
    </section>
  );
}

function Picture({ source, notes, disabled, onRemove }: { source: Source; notes: Metadata; disabled: boolean; onRemove: () => void }) {
  const { t, say, bytes } = useLanguage();
  const url = useObjectUrl(source.file);
  const known = facts.filter((name) => notes[name] !== undefined);
  return (
    <li>
      <span className="turn-frame">{url && <img src={url} alt="" loading="lazy" decoding="async" />}</span>
      <div>
        <div className="details-name"><h2><bdi>{source.path}</bdi></h2><RemoveButton name={source.path} disabled={disabled} onRemove={onRemove} /></div>
        {notes.blocks.length === 0 ? (
          <p className="verdict"><span className="mark-checked" />{t.details.none}</p>
        ) : (
          <>
            <dl>
              {notes.place && (
                <div data-place>
                  <dt>{t.details.place}</dt>
                  <dd><bdi dir="ltr">{placeText(notes.place)}</bdi> <CopyButton text={placeText(notes.place)} label={say(t.details.copyPlace, { file: source.path })}>{t.checksums.copyShort}</CopyButton></dd>
                </div>
              )}
              {known.map((name) => <div key={name}><dt>{t.details.facts[name]}</dt><dd><bdi>{notes[name] as string}</bdi></dd></div>)}
            </dl>
            <p className="hint">{t.details.found} {notes.blocks.map(({ name, bytes: size }) => `${t.details.blocks[name]} (${bytes(size)})`).join(t.details.comma)}</p>
          </>
        )}
      </div>
    </li>
  );
}
