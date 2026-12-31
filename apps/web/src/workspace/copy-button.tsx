"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useLanguage } from "../components/language.tsx";

/** Copies text and says so in place. */
export function CopyButton({ text, label, className, children }: { text: string | (() => Promise<string>); label?: string; className?: string; children: ReactNode }) {
  const { t } = useLanguage();
  const [state, setState] = useState<"copied" | "failed">();
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => setState(undefined), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  const copy = async () => {
    const worked = await Promise.resolve(typeof text === "string" ? text : text()).then((own) => navigator.clipboard.writeText(own)).then(() => true, () => false);
    setState(worked ? "copied" : "failed");
  };
  return (
    <>
      <button type="button" className={className} aria-label={label} disabled={text === ""} onClick={() => void copy()}>{state ? (state === "copied" ? t.copy.done : t.copy.failed) : children}</button>
      <span className="unseen" role="status">{state === "copied" ? t.copy.done : state === "failed" ? t.copy.failed : ""}</span>
    </>
  );
}
