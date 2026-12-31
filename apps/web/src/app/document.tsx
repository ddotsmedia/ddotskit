import "@ddotskit/ui/tokens.css";
import "../styles/fonts.css";
import "../styles/base.css";
import "../styles/pages.css";
import "../styles/tools.css";
import "../styles/workspace.css";
import type { ReactNode } from "react";
import { LanguageProvider } from "../components/language.tsx";
import { Shell } from "../components/shell.tsx";
import { themeScript } from "../components/theme.ts";
import type { Messages } from "../i18n/en.ts";
import { direction, type Locale } from "../i18n/index.ts";
import { toolCards } from "./tool-cards.ts";

export function Document({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  return (
    <html lang={locale} dir={direction(locale)} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <LanguageProvider locale={locale} messages={messages}>
          <Shell cards={toolCards}>{children}</Shell>
        </LanguageProvider>
      </body>
    </html>
  );
}
