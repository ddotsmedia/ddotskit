"use client";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "./language.tsx";
import type { ToolCard } from "./tool-cards.ts";
import { ToolFinder } from "./tool-finder.tsx";
import { useStarted } from "./use-started.ts";

/** Opens the tool search from any page, with the button or with Ctrl+K. */
export function Search({ cards }: { cards: readonly ToolCard[] }) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const started = useStarted();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyK" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      setOpen(true);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    // Another window, such as the one that confirms deleting, stays in front.
    if (!open || document.querySelector("dialog[open]")) return;
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
  }, [open]);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className="search" disabled={!started} data-starting={!started || undefined} aria-keyshortcuts="Control+K Meta+K" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4.5 4.5" /></svg>
        <span>{t.nav.search}</span><kbd aria-hidden="true" dir="ltr">Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="search-window"
        aria-label={t.nav.search}
        onClose={() => setOpen(false)}
        // A search field otherwise keeps the first Escape for clearing its text.
        onKeyDown={(event) => event.key === "Escape" && (event.preventDefault(), close())}
        // A click on the backdrop reaches the dialog itself.
        onClick={(event) => event.target === event.currentTarget && close()}
      >
        {open && (
          <div>
            <button type="button" className="quiet" onClick={close}>{t.nav.close}</button>
            <ToolFinder cards={cards} onFollow={close} />
          </div>
        )}
      </dialog>
    </>
  );
}
