import { ru } from "./ru";

/**
 * Locale registry. Kazakh is planned but has no approved translation yet, so it is `null`
 * and the switcher shows it as "скоро". To add it: create kk.ts with the same shape as ru.ts
 * (the `Content` type enforces this), register it here, and add an /kk route.
 */
export type Content = typeof ru;
export type Locale = "ru" | "kk";

export const LOCALES: Record<Locale, { label: string; content: Content | null }> = {
  ru: { label: "RU", content: ru },
  kk: { label: "ҚАЗ", content: null },
};

export function getContent(locale: Locale = "ru"): Content {
  return LOCALES[locale].content ?? ru;
}
