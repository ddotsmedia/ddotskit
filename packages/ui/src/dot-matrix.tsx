import { useId, useRef, useState, type KeyboardEvent } from "react";
import "./dot-matrix.css";

export type DotStatus = "waiting" | "running" | "checked" | "failed" | "cancelled";

export interface Dot {
  id: string;
  /** Names the output, for example "chair-front, 480 px". */
  label: string;
  status: DotStatus;
}

export interface DotRow {
  id: string;
  label: string;
  dots: readonly Dot[];
}

export interface DotMatrixProps {
  label: string;
  rows: readonly DotRow[];
  statusLabels: Readonly<Record<DotStatus, string>>;
  selectedId?: string;
  onSelect: (id: string) => void;
}

/** One dot for each planned output. A dot fills only after its file has been checked. */
export function DotMatrix({ label, rows, statusLabels, selectedId, onSelect }: DotMatrixProps) {
  const baseId = useId();
  const container = useRef<HTMLDivElement>(null);
  const [focusedId, setFocusedId] = useState<string>();
  const ids = rows.flatMap((row) => row.dots.map((dot) => dot.id));
  // The whole matrix is one tab stop, however many files it shows.
  const tabStop = [focusedId, selectedId].find((id) => id !== undefined && ids.includes(id)) ?? ids[0];

  function move(event: KeyboardEvent, rowIndex: number, dotIndex: number) {
    const rightToLeft = container.current !== null && getComputedStyle(container.current).direction === "rtl";
    const row = rows[rowIndex]!;
    const step = (offset: number) => row.dots[Math.min(Math.max(dotIndex + offset, 0), row.dots.length - 1)];
    const changeRow = (offset: number) => {
      for (let at = rowIndex + offset; at >= 0 && at < rows.length; at += offset) {
        const { dots } = rows[at]!;
        if (dots.length > 0) return dots[Math.min(dotIndex, dots.length - 1)];
      }
      return undefined;
    };
    const targets: Record<string, () => Dot | undefined> = {
      ArrowRight: () => step(rightToLeft ? -1 : 1),
      ArrowLeft: () => step(rightToLeft ? 1 : -1),
      ArrowDown: () => changeRow(1),
      ArrowUp: () => changeRow(-1),
      Home: () => row.dots[0],
      End: () => row.dots.at(-1),
    };
    const find = targets[event.key];
    if (!find) return;
    event.preventDefault();
    const target = find();
    if (!target) return;
    const buttons = container.current?.querySelectorAll<HTMLButtonElement>("button") ?? [];
    buttons[ids.indexOf(target.id)]?.focus();
  }

  return (
    <div ref={container} className="dot-matrix" role="group" aria-label={label}>
      {rows.map((row, rowIndex) => (
        <div key={row.id} role="group" aria-labelledby={`${baseId}-${rowIndex}`}>
          <p id={`${baseId}-${rowIndex}`} className="dot-matrix__label">{row.label}</p>
          <div className="dot-matrix__dots">
            {row.dots.map((dot, dotIndex) => (
              <button
                key={dot.id}
                type="button"
                className="dot-matrix__dot"
                data-status={dot.status}
                aria-label={`${dot.label}, ${statusLabels[dot.status]}`}
                aria-pressed={dot.id === selectedId}
                tabIndex={dot.id === tabStop ? 0 : -1}
                onFocus={() => setFocusedId(dot.id)}
                onKeyDown={(event) => move(event, rowIndex, dotIndex)}
                onClick={() => onSelect(dot.id)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
