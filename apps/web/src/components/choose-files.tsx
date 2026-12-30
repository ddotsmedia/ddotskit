"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { droppedFiles } from "../workspace/files.ts";
import { useLanguage } from "./language.tsx";
import { useStarted } from "./use-started.ts";

const accept = "image/jpeg,image/png,image/webp";

export interface ChooseFilesProps {
  className?: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  children: ReactNode;
}

export function ChooseFiles({ className, multiple = true, disabled = false, onFiles, children }: ChooseFilesProps) {
  const input = useRef<HTMLInputElement>(null);
  const started = useStarted();
  return (
    <>
      <button type="button" className={className} disabled={disabled || !started} data-starting={!started || undefined} onClick={() => input.current?.click()}>{children}</button>
      <input
        ref={input}
        hidden
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // Lets the same file be chosen again later.
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
    </>
  );
}

/** Accepts files dropped anywhere on the page. Stops the browser from opening them instead. */
export function DropAnywhere({ disabled = false, onFiles }: { disabled?: boolean; onFiles: (files: File[]) => void }) {
  const { t } = useLanguage();
  const [over, setOver] = useState(false);
  useEffect(() => {
    const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    const onDragOver = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = disabled ? "none" : "copy";
      setOver(!disabled);
    };
    const onDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) setOver(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setOver(false);
      if (!disabled && event.dataTransfer) void droppedFiles(event.dataTransfer).then((files) => files.length > 0 && onFiles(files));
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [disabled, onFiles]);
  return over ? <div className="drop-here" aria-hidden="true"><p>{t.files.dropHere}</p></div> : null;
}
