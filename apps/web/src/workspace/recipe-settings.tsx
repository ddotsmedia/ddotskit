"use client";
import { nameTokens } from "@ddotskit/engine";
import { outputTypes, toRecipe, widthRange, type PackSnapshot } from "@ddotskit/tools/website-pack";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../components/language.tsx";
import { useStarted } from "../components/use-started.ts";
import { saveRecipe } from "../storage/recipes.ts";
import { formatNames } from "./format-names.ts";
import { openRecipe } from "./open-recipe.ts";
import { getPackSession } from "./session.ts";

const tokenList = nameTokens.map((token) => `{${token}}`).join(" ");

function Widths({ widths }: { widths: readonly number[] }) {
  const { t, say } = useLanguage();
  const session = getPackSession();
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

function NamePattern({ pattern, example }: { pattern: string; example: string | undefined }) {
  const { t, say } = useLanguage();
  const session = getPackSession();
  // Holds text that is not a valid pattern yet, such as "{ba".
  const [draft, setDraft] = useState<string>();
  return (
    <div>
      <label htmlFor="pattern"><h3>{t.recipe.names}</h3></label>
      <input
        id="pattern"
        type="text"
        dir="ltr"
        spellCheck={false}
        autoCapitalize="off"
        value={draft ?? pattern}
        aria-invalid={draft !== undefined}
        aria-describedby="pattern-hint"
        onChange={(event) => setDraft(session.change({ pattern: event.target.value }) ? undefined : event.target.value)}
      />
      <p id="pattern-hint" className={draft === undefined ? "hint" : "error"}>
        {say(draft === undefined ? t.recipe.namesHint : t.recipe.namesError, { tokens: `\u2066${tokenList}\u2069` })}
      </p>
      {draft === undefined && example && <p className="hint">{say(t.recipe.namesExample, { name: `\u2068${example}\u2069` })}</p>}
    </div>
  );
}

function SaveRecipe({ pack, name, id }: { pack: PackSnapshot; name: string; id: string | undefined }) {
  const { t } = useLanguage();
  const started = useStarted();
  const [outcome, setOutcome] = useState<{ worked: boolean; settings: PackSnapshot["settings"]; name: string }>();
  async function save(event: FormEvent) {
    event.preventDefault();
    const recipe = toRecipe(id ?? crypto.randomUUID(), name.trim(), pack.settings);
    const worked = await saveRecipe(recipe).then(() => true, () => false);
    if (worked) openRecipe.set({ id: recipe.id, name: recipe.name });
    setOutcome({ worked, settings: pack.settings, name: recipe.name });
  }
  const current = outcome?.settings === pack.settings && outcome.name === name.trim() ? outcome : undefined;
  return (
    <form className="stack" onSubmit={(event) => void save(event)}>
      <label htmlFor="recipe-name"><h3>{t.recipe.name}</h3></label>
      <input id="recipe-name" type="text" dir="auto" required disabled={!started} maxLength={80} value={name} onChange={(event) => openRecipe.set({ ...(id && { id }), name: event.target.value })} />
      <button type="submit" disabled={!started || name.trim() === ""}>{t.recipe.save}</button>
      <p role="status" className={current?.worked === false ? "error" : "hint"}>{current && (current.worked ? t.recipe.saved : t.recipe.saveFailed)}</p>
    </form>
  );
}

export function RecipeSettings({ pack, running, name, id }: { pack: PackSnapshot; running: boolean; name: string; id: string | undefined }) {
  const { t } = useLanguage();
  const session = getPackSession();
  const started = useStarted();
  const { settings } = pack;
  const transparent = settings.format === "image/jpeg" && pack.sources.some(({ info }) => info?.mayBeTransparent);
  return (
    <section className="settings panel" aria-labelledby="recipe-title">
      <h2 id="recipe-title">{t.recipe.title}</h2>
      <fieldset disabled={running || !started}>
        <Widths widths={settings.widths} />
        <label className="tick">
          <input type="checkbox" checked={settings.enlarge} aria-describedby="enlarge-hint" onChange={(event) => session.change({ enlarge: event.target.checked })} />
          <span>{t.recipe.enlarge}<small id="enlarge-hint">{t.recipe.enlargeHint}</small></span>
        </label>
        <div role="radiogroup" aria-labelledby="format-title">
          <h3 id="format-title">{t.recipe.format}</h3>
          <div className="segments" dir="ltr">
            {outputTypes.map((type) => (
              <label key={type}>
                <input type="radio" name="format" checked={settings.format === type} onChange={() => session.change({ format: type })} />
                <span>{formatNames[type]}</span>
              </label>
            ))}
          </div>
          {transparent && <p className="hint">{t.recipe.transparent}</p>}
        </div>
        {settings.format !== "image/png" && (
          <div>
            <label className="with-value" htmlFor="quality"><h3>{t.recipe.quality}</h3><output htmlFor="quality">{settings.quality}</output></label>
            <input id="quality" type="range" min={1} max={100} value={settings.quality} onChange={(event) => session.change({ quality: event.target.valueAsNumber })} />
          </div>
        )}
        <NamePattern pattern={settings.pattern} example={pack.plan.outputs[0]?.name} />
      </fieldset>
      <SaveRecipe pack={pack} name={name} id={id} />
    </section>
  );
}
