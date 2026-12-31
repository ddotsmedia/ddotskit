"use client";
import { parseColour } from "@ddotskit/tools/design";
import type { imageTypes } from "@ddotskit/tools/image";
import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { useLanguage } from "../../components/language.tsx";
import { formatNames } from "../format-names.ts";

export interface NumberFieldProps {
  label: string;
  value: number | null;
  /** Returns false to refuse the number. An empty field sends `null`. */
  onCommit: (value: number | null) => boolean;
  error: string;
  placeholder?: string;
  hint?: string;
  heading?: boolean;
}

export function NumberField({ label, value, onCommit, error, placeholder, hint, heading = false }: NumberFieldProps) {
  const id = useId();
  // Keeps what the person types, such as an empty field on the way to another number.
  const [draft, setDraft] = useState<{ text: string; refused: boolean }>();
  const refused = draft?.refused ?? false;
  return (
    <div className="field">
      <label htmlFor={id}>{heading ? <h3>{label}</h3> : label}</label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        dir="ltr"
        autoComplete="off"
        value={draft?.text ?? value ?? ""}
        placeholder={placeholder}
        aria-invalid={refused}
        aria-describedby={refused || hint ? `${id}-note` : undefined}
        onBlur={() => !refused && setDraft(undefined)}
        onChange={(event) => {
          const text = event.target.value.trim();
          const wanted = text === "" ? null : Number(text);
          setDraft({ text, refused: (text !== "" && !/^\d+$/.test(text)) || !onCommit(wanted) });
        }}
      />
      {(refused || hint) && <p id={`${id}-note`} className={refused ? "error" : "hint"} role={refused ? "alert" : undefined}>{refused ? error : hint}</p>}
    </div>
  );
}

export function TextField({ label, value, onCommit, hint, error }: { label: string; value: string; onCommit: (value: string) => boolean; hint?: ReactNode; error?: ReactNode }) {
  const id = useId();
  // Holds text that is not valid yet, such as "{ba".
  const [draft, setDraft] = useState<string>();
  const note = draft === undefined ? hint : error;
  return (
    <div className="field">
      <label htmlFor={id}><h3>{label}</h3></label>
      <input
        id={id}
        type="text"
        dir="auto"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        value={draft ?? value}
        aria-invalid={draft !== undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        onChange={(event) => setDraft(onCommit(event.target.value) ? undefined : event.target.value)}
      />
      {note && <p id={`${id}-note`} className={draft === undefined ? "hint" : "error"}>{note}</p>}
    </div>
  );
}

export function Tick({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <label className="tick">
      <input type="checkbox" checked={checked} aria-describedby={hint && id} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}{hint && <small id={id}>{hint}</small>}</span>
    </label>
  );
}

export interface SegmentsProps<Value extends string> {
  title: string;
  options: readonly { value: Value; label: ReactNode; name?: string }[];
  value: Value;
  onChange: (value: Value) => void;
  ltr?: boolean;
  children?: ReactNode;
}

export function Segments<Value extends string>({ title, options, value, onChange, ltr = false, children }: SegmentsProps<Value>) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className="segments" data-count={options.length} dir={ltr ? "ltr" : undefined}>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={id} aria-label={option.name} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {children}
    </div>
  );
}

type ImageType = (typeof imageTypes)[number];
export function FormatField<Type extends ImageType>({ types, value, onChange, children }: { types: readonly Type[]; value: Type; onChange: (type: Type) => void; children?: ReactNode }) {
  const { t } = useLanguage();
  return <Segments title={t.recipe.format} ltr options={types.map((type) => ({ value: type, label: formatNames[type] }))} value={value} onChange={onChange}>{children}</Segments>;
}

export function QualityField({ value, hint, onChange }: { value: number; hint?: string; onChange: (value: number) => void }) {
  const { t } = useLanguage();
  const id = useId();
  return (
    <div>
      <label className="with-value" htmlFor={id}><h3>{t.recipe.quality}</h3><output htmlFor={id}>{value}</output></label>
      <input id={id} type="range" min={1} max={100} value={value} aria-describedby={hint && `${id}-hint`} onChange={(event) => onChange(event.target.valueAsNumber)} />
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
    </div>
  );
}

export function Slider({ label, value, text = String(value), min, max, onChange }: { label: string; value: number; text?: string; min: number; max: number; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div>
      <label className="with-value" htmlFor={id}><h3>{label}</h3><output htmlFor={id}>{text}</output></label>
      <input id={id} type="range" min={min} max={max} value={value} aria-valuetext={text} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </div>
  );
}

export function Choice<Value extends string>({ label, value, options, onChange }: { label: string; value: Value; options: readonly { value: Value; label: string }[]; onChange: (value: Value) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}><h3>{label}</h3></label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value as Value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  );
}

/** Accepts any way of writing a colour, and a colour from the screen where the browser offers it. */
export function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { t, say } = useLanguage();
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const refused = draft !== undefined && parseColour(draft) === undefined;
  const canPick = useSyncExternalStore(never, () => "EyeDropper" in window, () => false);
  const pick = async () => {
    const Dropper = (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    // The person can also change their mind, which counts as a failure.
    const picked = await new Dropper().open().catch(() => undefined);
    const colour = picked && parseColour(picked.sRGBHex);
    if (colour) onChange(colour);
  };
  return (
    <div className="field">
      <label htmlFor={id}><h3>{label}</h3></label>
      <div className="colour-field">
        <input type="color" aria-label={say(t.contrast.chooser, { name: label })} value={value} onChange={(event) => onChange(event.target.value)} />
        <input
          id={id}
          type="text"
          dir="ltr"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={draft ?? value}
          aria-invalid={refused}
          aria-describedby={refused ? `${id}-note` : undefined}
          onBlur={() => !refused && setDraft(undefined)}
          onChange={(event) => {
            setDraft(event.target.value);
            const colour = parseColour(event.target.value);
            if (colour) onChange(colour);
          }}
        />
        {canPick && <button type="button" className="dropper" aria-label={t.contrast.pick} title={t.contrast.pick} onClick={() => void pick()}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 20l1-4 9-9 3 3-9 9zM13 6l2-2a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3l-2 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></button>}
      </div>
      {refused && <p id={`${id}-note`} className="error" role="alert">{t.contrast.colourError}</p>}
    </div>
  );
}
const never = () => () => undefined;
