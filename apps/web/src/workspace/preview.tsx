"use client";
import type { imageTypes } from "@ddotskit/tools/image";
import type { PlannedOutput, Source } from "@ddotskit/tools/runtime";
import { useState, type CSSProperties } from "react";
import { useLanguage } from "../components/language.tsx";
import { formatNames } from "./format-names.ts";
import { useObjectUrl } from "./use-object-url.ts";

export interface PreviewProps {
  source: Source | undefined;
  output: PlannedOutput | undefined;
  content: Blob | undefined;
}

export function Preview({ source, output, content }: PreviewProps) {
  const { t, bytes } = useLanguage();
  const [split, setSplit] = useState(50);
  const original = useObjectUrl(source?.file);
  const result = useObjectUrl(content);
  const image = source?.facts?.image;
  if (!source || !image || !original) return null;
  const { width, height } = image;
  return (
    <figure className="compare">
      {/* Pictures are not mirrored in Arabic, so neither is the divider. */}
      <div dir="ltr" style={{ "--split": `${split}%`, aspectRatio: `${width} / ${height}` } as CSSProperties}>
        <img src={original} alt="" />
        {result && output && (
          <>
            <img className="result" src={result} alt="" />
            <span className="handle" />
            <input type="range" min={0} max={100} value={split} aria-label={t.work.split} aria-valuetext={`${split}%`} onChange={(event) => setSplit(event.target.valueAsNumber)} />
          </>
        )}
      </div>
      <figcaption>
        <span><strong>{t.work.original}</strong> <bdi dir="ltr">{width} × {height}</bdi><bdi>{bytes(source.file.size)}</bdi></span>
        {result && output && content ? (
          <span><strong>{formatNames[output.type as (typeof imageTypes)[number]]}</strong> <bdi dir="ltr">{output.width} × {output.height}</bdi><bdi>{bytes(content.size)}</bdi></span>
        ) : (
          <span>{t.work.previewNone}</span>
        )}
      </figcaption>
    </figure>
  );
}
