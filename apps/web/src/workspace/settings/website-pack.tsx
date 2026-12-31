"use client";
import { imageTypes } from "@ddotskit/tools/image";
import type { Session } from "@ddotskit/tools/runtime";
import { packTokens, widthRange, type PackSettings } from "@ddotskit/tools/website-pack";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { FormatField, QualityField, TextField, Tick } from "./fields.tsx";

const tokens = `\u2066${packTokens.map((token) => `{${token}}`).join(" ")}\u2069`;

function Widths({ session, widths }: { session: Session<PackSettings>; widths: readonly number[] }) {
  const { t, say } = useLanguage();
  const [draft, setDraft] = useState("");
  const [refused, setRefused] = useState(false);
  function add(event: FormEvent) {
    event.preventDefault();
    const worked = /^\d+$/.test(draft) && session.change({ widths: [...widths, Number(draft)].sort((a, b) => a - b) });
    setRefused(!worked);
    if (worked) setDraft("");
  }
  return (
    <div role="group" aria-labelledby="widths-title">
      <h3 id="widths-title">{t.recipe.widths}</h3>
      <ul className="chips">
        {widths.map((width) => (
          <li key={width}>
            <button
              type="button"
              disabled={widths.length === 1}
              title={widths.length === 1 ? t.recipe.lastWidth : undefined}
              aria-label={say(t.recipe.removeWidth, { width: String(width) })}
              onClick={() => session.change({ widths: widths.filter((other) => other !== width) })}
            >
              {width}
            </button>
          </li>
        ))}
      </ul>
      <form className="add-width" onSubmit={add} noValidate>
        <input
          type="text"
          inputMode="numeric"
          dir="ltr"
          value={draft}
          aria-label={t.recipe.addWidth}
          placeholder="1200"
          aria-invalid={refused}
          aria-describedby={refused ? "width-error" : undefined}
          onChange={(event) => {
            setDraft(event.target.value.trim());
            setRefused(false);
          }}
        />
        <button type="submit">{t.recipe.add}</button>
      </form>
      {refused && <p id="width-error" className="error" role="alert">{say(t.recipe.widthError, { ...widthRange, max: String(widthRange.max) })}</p>}
    </div>
  );
}

export function WebsitePackSettings({ session, state }: PanelProps<PackSettings>) {
  const { t, say } = useLanguage();
  const { settings, sources, outputs } = state;
  const transparent = settings.format === "image/jpeg" && sources.some(({ facts }) => facts?.image?.mayBeTransparent);
  const example = outputs[0]?.name;
  return (
    <>
      <Widths session={session} widths={settings.widths} />
      <Tick label={t.recipe.enlarge} hint={t.recipe.enlargeHint} checked={settings.enlarge} onChange={(enlarge) => session.change({ enlarge })} />
      <FormatField types={imageTypes} value={settings.format} onChange={(format) => session.change({ format })}>
        {transparent && <p className="hint">{t.recipe.transparent}</p>}
      </FormatField>
      {settings.format !== "image/png" && <QualityField value={settings.quality} onChange={(quality) => session.change({ quality })} />}
      <TextField
        label={t.recipe.names}
        value={settings.pattern}
        onCommit={(pattern) => session.change({ pattern })}
        hint={<>{say(t.recipe.namesHint, { tokens })}{example && <><br />{say(t.recipe.namesExample, { name: `\u2068${example}\u2069` })}</>}</>}
        error={say(t.recipe.namesError, { tokens })}
      />
    </>
  );
}
