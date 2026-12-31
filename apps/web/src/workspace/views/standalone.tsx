"use client";
import { convertText, longestText, type EncodeSettings } from "@ddotskit/tools/data";
import { emptyQr, qrSquares, qrSvg, qrText, qrWarnings, type QrContent, type QrSettings } from "@ddotskit/tools/design";
import { useId, useMemo, useState } from "react";
import { useLanguage } from "../../components/language.tsx";
import { useStarted } from "../../components/use-started.ts";
import { CopyButton } from "../copy-button.tsx";
import { download } from "../files.ts";
import { Segments, Tick } from "../settings/fields.tsx";
import type { PanelProps } from "../ui.ts";
import { useObjectUrl } from "../use-object-url.ts";

export function EncodeView({ session, state: { settings, edits } }: PanelProps<EncodeSettings>) {
  const { t } = useLanguage();
  const id = useId();
  const started = useStarted();
  const text = edits.text ?? "";
  const result = useMemo(() => convertText(text, settings), [text, settings]);
  const answer = "text" in result ? result.text : "";
  const encodes = settings.direction === "encode";
  const area = { rows: 8, dir: "auto", spellCheck: false, autoCapitalize: "off", autoComplete: "off" } as const;
  return (
    <section className="listing panel exchange">
      <div className="field">
        <label htmlFor={`${id}-in`}><h2>{encodes ? t.encode.plain : t.encode.coded}</h2></label>
        <textarea id={`${id}-in`} {...area} maxLength={longestText} disabled={!started} aria-invalid={"problem" in result} aria-describedby={`${id}-note`} value={text} onChange={(event) => session.edit({ text: event.target.value })} />
        <p id={`${id}-note`} role="status" className="error">{"problem" in result && t.encode.problems[result.problem]}</p>
      </div>
      <div className="field">
        <label htmlFor={`${id}-out`}><h2>{encodes ? t.encode.coded : t.encode.plain}</h2></label>
        <textarea id={`${id}-out`} {...area} readOnly value={answer} />
      </div>
      <div className="row">
        <CopyButton className="primary" text={answer}>{t.encode.copy}</CopyButton>
        <button type="button" disabled={answer === ""} onClick={() => download(new Blob([answer], { type: "text/plain" }), encodes ? "encoded.txt" : "decoded.txt")}>{t.encode.save}</button>
        <button
          type="button"
          disabled={answer === ""}
          onClick={() => {
            session.edit({ text: answer });
            session.change({ direction: encodes ? "decode" : "encode" });
          }}
        >
          {t.encode.swap}
        </button>
      </div>
    </section>
  );
}

const pictureSide = 1200;

export function QrView({ session, state: { settings, edits } }: PanelProps<QrSettings>) {
  const { t } = useLanguage();
  const id = useId();
  const started = useStarted();
  const content = edits.qr ?? emptyQr;
  const { wifi } = content;
  const [visible, setVisible] = useState(false);
  const text = qrText(content);
  const squares = useMemo(() => qrSquares(text, settings.level), [text, settings.level]);
  const svg = useMemo(() => squares && new Blob([qrSvg(squares, settings)], { type: "image/svg+xml" }), [squares, settings]);
  const url = useObjectUrl(svg);
  const change = (next: Partial<QrContent>) => session.edit({ qr: { ...content, ...next } });
  const changeWifi = (next: Partial<QrContent["wifi"]>) => change({ wifi: { ...wifi, ...next } });
  const field = { spellCheck: false, autoCapitalize: "off", autoComplete: "off" } as const;
  const warnings = squares ? qrWarnings(settings) : [];

  function savePicture() {
    const { margin, colour, background } = settings;
    const side = squares!.length + 2 * margin;
    // Whole pixels for each square keep the edges sharp.
    const step = Math.ceil(pictureSide / side);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side * step;
    const drawing = canvas.getContext("2d")!;
    drawing.fillStyle = background;
    drawing.fillRect(0, 0, canvas.width, canvas.height);
    drawing.fillStyle = colour;
    squares!.forEach((row, y) => row.forEach((dark, x) => dark && drawing.fillRect((x + margin) * step, (y + margin) * step, step, step)));
    canvas.toBlob((picture) => picture && download(picture, "qr-code.png"), "image/png");
  }

  return (
    <div className="qr">
      <section className="listing panel">
        {/* What is chosen before the page has started would be lost. */}
        <fieldset disabled={!started}>
          <Segments title={t.qr.kind} options={[{ value: "text", label: t.qr.text }, { value: "wifi", label: "Wi-Fi" }]} value={content.kind} onChange={(kind) => change({ kind })} />
          {content.kind === "text" ? (
            <div className="field">
              <label htmlFor={id}>{t.qr.textLabel}</label>
              <textarea id={id} rows={5} dir="auto" {...field} value={content.text} onChange={(event) => change({ text: event.target.value })} />
            </div>
          ) : (
            <>
              <div className="field"><label htmlFor={`${id}-name`}>{t.qr.network}</label><input id={`${id}-name`} type="text" dir="auto" {...field} value={wifi.name} onChange={(event) => changeWifi({ name: event.target.value })} /></div>
              <Segments title={t.qr.security} options={[{ value: "WPA", label: "WPA" }, { value: "WEP", label: "WEP" }, { value: "nopass", label: t.qr.open }]} value={wifi.security} onChange={(security) => changeWifi({ security })} />
              {wifi.security !== "nopass" && (
                <>
                  <div className="field"><label htmlFor={`${id}-password`}>{t.qr.password}</label><input id={`${id}-password`} type={visible ? "text" : "password"} dir="ltr" {...field} value={wifi.password} onChange={(event) => changeWifi({ password: event.target.value })} /></div>
                  <Tick label={t.protect.show} checked={visible} onChange={setVisible} />
                </>
              )}
              <Tick label={t.qr.hidden} checked={wifi.hidden} onChange={(hidden) => changeWifi({ hidden })} />
            </>
          )}
        </fieldset>
        <p className="hint">{t.qr.permanent}</p>
      </section>
      <section className="listing panel qr-result" aria-labelledby={`${id}-code`}>
        <h2 id={`${id}-code`}>{t.qr.result}</h2>
        <div className="qr-code">{url ? <img src={url} alt={t.qr.alt} /> : <p className="hint">{text === "" ? t.qr.waiting : t.qr.tooLong}</p>}</div>
        <div role="status">{warnings.map((warning) => <p key={warning} className="warning">{t.qr.warnings[warning]}</p>)}</div>
        <div className="row">
          <button type="button" className="primary" disabled={!squares} onClick={savePicture}>{t.qr.savePng}</button>
          <button type="button" disabled={!svg} onClick={() => download(svg!, "qr-code.svg")}>{t.qr.saveSvg}</button>
        </div>
      </section>
    </div>
  );
}
