"use client";
import type { Source } from "@ddotskit/tools/runtime";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { drawPage } from "../pdf-pages.ts";

export const thumbSize = 132;

/** A drawing of one page. Its outline shows at once, and the content follows when it scrolls into view. */
export function PageThumb({ source, page, turn = 0, children }: { source: Source; page: number; turn?: number; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  const { file, password, facts } = source;
  const { width, height } = facts!.pdf!.pages[page]!;
  useEffect(() => {
    let near = false;
    let started = false;
    const watcher = new IntersectionObserver(
      (entries) => {
        near = entries.some((entry) => entry.isIntersecting);
        if (!near || started) return;
        started = true;
        // Without a drawing the outline and page number remain, and every tool still works.
        drawPage(canvas.current!, { file, password, page, size: thumbSize, wanted: () => near }).then(
          (done) => (done ? setDrawn(true) : (started = false)),
          () => undefined,
        );
      },
      { rootMargin: "300px" },
    );
    watcher.observe(canvas.current!);
    return () => {
      near = false;
      watcher.disconnect();
    };
  }, [file, password, page]);
  const scale = thumbSize / Math.max(width, height);
  return (
    <span className="thumb">
      <canvas ref={canvas} aria-hidden="true" data-drawn={drawn || undefined} style={{ width: Math.max(8, width * scale), height: Math.max(8, height * scale), transform: turn ? `rotate(${turn}deg)` : undefined }} />
      {children && <span className="thumb-over" style={{ width: Math.max(8, width * scale), height: Math.max(8, height * scale) }}>{children}</span>}
    </span>
  );
}
