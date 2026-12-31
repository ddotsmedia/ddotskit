"use client";
import { gradientCss, type GradientSettings } from "@ddotskit/tools/design";
import { useLanguage } from "../../components/language.tsx";
import { useStarted } from "../../components/use-started.ts";
import { CopyButton } from "../copy-button.tsx";
import { download } from "../files.ts";
import type { PanelProps } from "../ui.ts";

export function GradientView({ state: { settings } }: PanelProps<GradientSettings>) {
  const { t } = useLanguage();
  const started = useStarted();
  const lines = gradientCss(settings);
  // Shows the last line that this browser understands, as it would on a real page.
  const shown = started ? lines.findLast((line) => CSS.supports("background", line)) : lines[0];
  const text = `${lines.map((line) => `background: ${line};`).join("\n")}\n`;
  return (
    <>
      <div className="gradient" role="img" aria-label={t.gradient.preview} style={{ background: shown }} />
      <section className="listing panel">
        <div className="table-title"><h2 id="gradient-code">{t.scale.code}</h2></div>
        <pre className="scale-code" dir="ltr" tabIndex={0} role="region" aria-labelledby="gradient-code"><code>{text}</code></pre>
        {settings.even && <p className="hint">{t.gradient.twoLines}</p>}
        <div className="row">
          <CopyButton className="primary" text={text}>{t.scale.copy}</CopyButton>
          <button type="button" onClick={() => download(new Blob([`.gradient {\n${text.replace(/^(?=.)/gm, "  ")}}\n`], { type: "text/css" }), "gradient.css")}>{t.scale.save}</button>
        </div>
      </section>
    </>
  );
}
