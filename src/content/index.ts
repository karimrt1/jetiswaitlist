import { kk } from "./kk";
import { ru } from "./ru";

/**
 * Locale registry. Every locale has the same shape as ru.ts (the `Content` type enforces it).
 *
 * `reviewed: false` means the copy is a machine translation that a native speaker has not
 * checked yet. Such a locale is still served and reachable from the language switch, but its
 * pages are noindex and it is left out of the sitemap and hreflang links. Flip it to true
 * once the translation is approved.
 */
export type Content = typeof ru;
export type Locale = "ru" | "kk";

export const DEFAULT_LOCALE: Locale = "ru";

export const LOCALES: Record<
  Locale,
  { label: string; name: string; htmlLang: string; ogLocale: string; prefix: string; content: Content; reviewed: boolean }
> = {
  ru: { label: "RU", name: "Русский", htmlLang: "ru", ogLocale: "ru_RU", prefix: "", content: ru, reviewed: true },
  kk: { label: "ҚАЗ", name: "Қазақша", htmlLang: "kk", ogLocale: "kk_KZ", prefix: "/kk", content: kk, reviewed: false },
};

export const LOCALE_ORDER: Locale[] = ["ru", "kk"];

export function getContent(locale: Locale = DEFAULT_LOCALE): Content {
  return LOCALES[locale].content;
}

/** Path of a page in the given locale: localePath("kk", "/#join") → "/kk#join". */
export function localePath(locale: Locale, path = "/"): string {
  const prefix = LOCALES[locale].prefix;
  if (!prefix) return path;
  if (path === "/") return prefix;
  if (path.startsWith("/#")) return `${prefix}${path.slice(1)}`;
  return `${prefix}${path}`;
}

/**
 * hreflang alternates for a page, built only from locales whose translation is approved.
 * Undefined while fewer than two are approved: a single language needs no alternates.
 */
export function languageAlternates(path = "/"): Record<string, string> | undefined {
  const reviewed = LOCALE_ORDER.filter((locale) => LOCALES[locale].reviewed);
  if (reviewed.length < 2) return undefined;
  const languages: Record<string, string> = {};
  for (const locale of reviewed) languages[LOCALES[locale].htmlLang] = localePath(locale, path);
  languages["x-default"] = localePath(DEFAULT_LOCALE, path);
  return languages;
}
