import type { Metadata } from "next";
import { locales, path, type Locale } from "../i18n/index.ts";

/** Known only once the website has a domain. Until then, search engines are asked to stay away. */
const site = process.env.SITE_URL;

/** `page` is the address without its language. A page that has none is not for search engines. */
export function describe(locale: Locale, page: string | undefined, title: string, description: string): Metadata {
  const full = title.startsWith("DdotsKit") ? title : `${title} | DdotsKit`;
  const shared: Metadata = {
    title: full,
    description,
    applicationName: "DdotsKit",
    manifest: `/app-${locale}.webmanifest`,
    icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  };
  if (!site || page === undefined) return { ...shared, robots: { index: false } };
  const address = path(locale, page);
  const image = { url: `/icons/share-${locale}.png`, width: 1200, height: 630, alt: "DdotsKit" };
  return {
    ...shared,
    metadataBase: new URL(site),
    alternates: { canonical: address, languages: { ...Object.fromEntries(locales.map((other) => [other, path(other, page)])), "x-default": page } },
    openGraph: { type: "website", siteName: "DdotsKit", title: full, description, url: address, locale: locale === "ar" ? "ar_AE" : "en", images: [image] },
    twitter: { card: "summary_large_image", title: full, description, images: [image.url] },
  };
}
