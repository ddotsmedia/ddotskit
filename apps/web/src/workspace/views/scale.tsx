"use client";
import { colourScale, contrastText, scaleText, type ScaleSettings } from "@ddotskit/tools/design";
import { useMemo } from "react";
import { useLanguage } from "../../components/language.tsx";
import { CopyButton } from "../copy-button.tsx";
import { download } from "../files.ts";
import type { PanelProps } from "../ui.ts";

export function ScaleView({ state: { settings } }: PanelProps<ScaleSettings>) {
  const { t, say } = useLanguage();
  const steps = useMemo(() => colourScale(settings.colour), [settings.colour]);
  const text = scaleText(steps, settings);
  const json = settings.format === "json";
  return (
    <>
      <section className="listing panel">
        <h2>{t.scale.title}</h2>
        <ul className="scale">
          {steps.map(({ step, colour, own, onWhite, onBlack }) => {
            // The label always takes the side that reads better.
            const light = onWhite >= onBlack;
            return (
              <li key={step} style={{ background: colour, color: light ? "#ffffff" : "#000000" }}>
                <strong>{step}</strong>
                <CopyButton className="hex" text={colour} label={say(t.palette.copyColour, { colour })}><bdi dir="ltr">{colour}</bdi></CopyButton>
                {own && <span className="own">{t.scale.own}</span>}
                <small>{say(light ? t.scale.white : t.scale.black, { ratio: contrastText(light ? onWhite : onBlack) })}</small>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="listing panel" aria-label={t.scale.sample}>
        <h2>{t.scale.sample}</h2>
        <div className="scale-sample" style={{ background: steps[0]!.colour, color: steps[9]!.colour, borderColor: steps[2]!.colour }}>
          <strong>{t.scale.sampleTitle}</strong>
          <p style={{ color: steps[8]!.colour }}>{t.scale.sampleText}</p>
          <span style={{ background: steps[7]!.colour, color: steps[0]!.colour }}>{t.scale.sampleButton}</span>
        </div>
      </section>
      <section className="listing panel">
        <div className="table-title"><h2 id="scale-code">{t.scale.code}</h2></div>
        <pre className="scale-code" dir="ltr" tabIndex={0} role="region" aria-labelledby="scale-code"><code>{text}</code></pre>
        <div className="row">
          <CopyButton className="primary" text={text}>{t.scale.copy}</CopyButton>
          <button type="button" onClick={() => download(new Blob([text], { type: json ? "application/json" : "text/css" }), `${settings.name}.${json ? "json" : "css"}`)}>{t.scale.save}</button>
        </div>
      </section>
    </>
  );
}
