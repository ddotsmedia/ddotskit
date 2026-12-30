"use client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getPackSession, subscribe } from "./session.ts";

export function usePack() {
  const session = getPackSession();
  return { session, pack: useSyncExternalStore(subscribe, session.getSnapshot, session.getSnapshot) };
}

/** An address for showing a file on the page. It is released when the file is no longer shown. */
export function useObjectUrl(content: Blob | undefined): string | undefined {
  const url = useMemo(() => (content ? URL.createObjectURL(content) : undefined), [content]);
  useEffect(() => {
    if (!url) return;
    // Development mode runs effects twice, so the release waits to see whether the address is still in use.
    releases.get(url)?.();
    return () => {
      const timer = setTimeout(() => {
        releases.delete(url);
        URL.revokeObjectURL(url);
      }, 1000);
      releases.set(url, () => clearTimeout(timer));
    };
  }, [url]);
  return url;
}
const releases = new Map<string, () => void>();
