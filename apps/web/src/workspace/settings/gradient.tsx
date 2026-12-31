"use client";
import { gradientKinds, mostStops, type GradientSettings } from "@ddotskit/tools/design";
import { useLanguage } from "../../components/language.tsx";
import type { PanelProps } from "../ui.ts";
import { ColourField, Segments, Slider, Tick } from "./fields.tsx";

export function GradientPanel({ session, state: { settings } }: PanelProps<GradientSettings>) {
  const { t, say } = useLanguage();
  const { kind, angle, colours, places, even } = settings;
  const replace = <Value,>(list: readonly Value[], at: number, value: Value) => list.map((own, which) => (which === at ? value : own));
  function add() {
    // The new colour lands in the widest space, where there is room to move it.
    const order = places.map((place, at) => ({ place, at })).sort((first, second) => first.place - second.place);
    let widest = 0;
    for (let at = 1; at < order.length - 1; at++) if (order[at + 1]!.place - order[at]!.place > order[widest + 1]!.place - order[widest]!.place) widest = at;
    const [from, to] = [order[widest]!, order[widest + 1]!];
    session.change({ colours: [...colours, colours[from.at]!], places: [...places, Math.round((from.place + to.place) / 2)] });
  }
  const without = <Value,>(list: readonly Value[], at: number) => list.filter((_, which) => which !== at);
  return (
    <>
      <Segments title={t.gradient.kind} options={gradientKinds.map((value) => ({ value, label: t.gradient.kinds[value] }))} value={kind} onChange={(value) => session.change({ kind: value })} />
      {kind !== "radial" && <Slider label={t.gradient.angle} value={angle} text={`${angle}°`} min={0} max={360} onChange={(value) => session.change({ angle: value })} />}
      {colours.map((colour, at) => {
        const name = say(t.gradient.colour, { number: at + 1 });
        return (
          <div key={at} role="group" aria-label={name} className="stop">
            <ColourField label={name} value={colour} onChange={(value) => session.change({ colours: replace(colours, at, value) })} />
            <Slider label={say(t.gradient.place, { number: at + 1 })} value={places[at]!} text={`${places[at]}%`} min={0} max={100} onChange={(value) => session.change({ places: replace(places, at, value) })} />
            {colours.length > 2 && <button type="button" className="quiet" onClick={() => session.change({ colours: without(colours, at), places: without(places, at) })}>{say(t.gradient.remove, { number: at + 1 })}</button>}
          </div>
        );
      })}
      {colours.length < mostStops && <button type="button" onClick={add}>{t.gradient.add}</button>}
      <Tick label={t.gradient.even} hint={t.gradient.evenHint} checked={even} onChange={(value) => session.change({ even: value })} />
    </>
  );
}
