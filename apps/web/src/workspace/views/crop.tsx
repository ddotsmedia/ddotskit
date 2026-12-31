"use client";
import { cropArea, dragArea, toShares, type CropSettings, type Handle } from "@ddotskit/tools/image";
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { useLanguage } from "../../components/language.tsx";
import { useObjectUrl } from "../use-object-url.ts";
import type { PanelProps } from "../ui.ts";
import { Dots } from "./pictures.tsx";

const corners = ["nw", "ne", "se", "sw"] as const;
const edges = ["n", "e", "s", "w"] as const;
type Area = ReturnType<typeof cropArea>;

export function CropView(props: PanelProps<CropSettings>) {
  return (
    <>
      <Dots {...(props as unknown as PanelProps<unknown>)} />
      <CropEditor {...props} />
    </>
  );
}

interface Drag {
  handle: Handle;
  from: Area;
  x: number;
  y: number;
  /** Picture pixels for each pixel on the screen. */
  scale: number;
  area: Area;
}

function CropEditor({ session, state: { settings }, shown, running }: PanelProps<CropSettings>) {
  const { t, bytes } = useLanguage();
  // While dragging, only this picture changes. The plan and undo history change once, at the end.
  const [drag, setDrag] = useState<Drag>();
  const url = useObjectUrl(shown.source?.file);
  const image = shown.source?.facts?.image;
  if (!image || !url || !shown.source) return null;
  const area = drag?.area ?? cropArea(image, settings);
  const commit = (next: Area) => session.change(toShares(image, next));

  function start(handle: Handle, event: PointerEvent<HTMLButtonElement>) {
    if (running || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const scale = image!.width / event.currentTarget.closest("[data-frame]")!.getBoundingClientRect().width;
    setDrag({ handle, from: area, x: event.clientX, y: event.clientY, scale, area });
  }
  const moved = (drag: Drag, event: PointerEvent) => dragArea(image!, drag.from, drag.handle, (event.clientX - drag.x) * drag.scale, (event.clientY - drag.y) * drag.scale, settings.ratio);
  function follow(event: PointerEvent) {
    if (drag) setDrag({ ...drag, area: moved(drag, event) });
  }
  function finish(event: PointerEvent) {
    // A quick movement can end before its last step was drawn, so the end counts from where the pointer is now.
    if (drag) commit(moved(drag, event));
    setDrag(undefined);
  }
  function press(handle: Handle, event: KeyboardEvent) {
    const step = event.shiftKey ? 1 : Math.max(1, Math.round(Math.max(image!.width, image!.height) / 100));
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    commit(dragArea(image!, area, handle, ...move, settings.ratio));
  }
  const share = (value: number, whole: number) => `${(value / whole) * 100}%`;
  const handleProps = (handle: Handle) => ({
    type: "button" as const,
    disabled: running,
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => start(handle, event),
    onPointerMove: follow,
    onPointerUp: finish,
    onPointerCancel: () => setDrag(undefined),
    onKeyDown: (event: KeyboardEvent) => press(handle, event),
  });
  return (
    <figure className="crop">
      <div data-frame dir="ltr" style={{ aspectRatio: `${image.width} / ${image.height}`, "--shape": image.width / image.height } as CSSProperties}>
        <img src={url} alt="" draggable={false} />
        <div className="crop-area" style={{ left: share(area.x, image.width), top: share(area.y, image.height), width: share(area.width, image.width), height: share(area.height, image.height) }}>
          <button className="crop-move" aria-label={t.crop.move} aria-describedby="crop-keys" {...handleProps("move")} />
          {/* A fixed shape can only grow from its corners. */}
          {(settings.ratio === "free" ? [...corners, ...edges] : corners).map((handle) => (
            <button key={handle} className="crop-handle" data-handle={handle} aria-label={t.crop.handles[handle]} aria-describedby="crop-keys" {...handleProps(handle)} />
          ))}
        </div>
      </div>
      <figcaption>
        <span><strong>{t.work.original}</strong> <bdi dir="ltr">{image.width} × {image.height}</bdi><bdi>{bytes(shown.source.file.size)}</bdi></span>
        <span><strong>{t.crop.result}</strong> <bdi dir="ltr" data-testid="crop-size">{area.width} × {area.height}</bdi></span>
      </figcaption>
      <p id="crop-keys" className="hint">{t.crop.keys}</p>
    </figure>
  );
}
