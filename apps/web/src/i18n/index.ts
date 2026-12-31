import type { Forms } from "./plural.ts";

export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];

// Western digits match file names, sizes and the usual style of business websites in the UAE.
const tags: Record<Locale, string> = { en: "en", ar: "ar-AE-u-nu-latn" };
export const direction = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");
export const path = (locale: Locale, page: string) => (locale === "en" ? page : `/ar${page}`);

export type Values = Readonly<Record<string, string | number>>;

export function formatNumber(locale: Locale, value: number): string {
  return new Intl.NumberFormat(tags[locale]).format(value);
}

/** Fills in `{name}` placeholders. `count` also chooses the plural form. */
export function formatMessage(locale: Locale, message: string | Forms, values: Values = {}): string {
  const count = values.count;
  const text = typeof message === "string" ? message : ((typeof count === "number" && message[new Intl.PluralRules(tags[locale]).select(count)]) || message.other);
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = Object.hasOwn(values, name) ? values[name]! : whole;
    return typeof value === "number" ? formatNumber(locale, value) : value;
  });
}

export function formatBytes(locale: Locale, bytes: number): string {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;
  const power = Math.min(units.length - 1, bytes < 1000 ? 0 : Math.floor(Math.log10(bytes) / 3));
  const amount = bytes / 1000 ** power;
  return new Intl.NumberFormat(tags[locale], { style: "unit", unit: units[power]!, unitDisplay: locale === "ar" || power === 0 ? "long" : "short", maximumFractionDigits: power > 0 && amount < 10 ? 1 : 0 }).format(amount);
}
