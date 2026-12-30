"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Messages } from "../i18n/en.ts";
import { formatBytes, formatMessage, formatNumber, path, type Locale, type Values } from "../i18n/index.ts";
import type { Forms } from "../i18n/plural.ts";

export interface Language {
  locale: Locale;
  t: Messages;
  say: (message: string | Forms, values?: Values) => string;
  number: (value: number) => string;
  bytes: (value: number) => string;
  /** The address of a page in the current language. */
  to: (page: string) => string;
}

const LanguageContext = createContext<Language | undefined>(undefined);

export function LanguageProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  const language = useMemo<Language>(
    () => ({
      locale,
      t: messages,
      say: (message, values) => formatMessage(locale, message, values),
      number: (value) => formatNumber(locale, value),
      bytes: (value) => formatBytes(locale, value),
      to: (page) => path(locale, page),
    }),
    [locale, messages],
  );
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export function useLanguage(): Language {
  const language = useContext(LanguageContext);
  if (!language) throw new Error("LanguageProvider is missing");
  return language;
}
