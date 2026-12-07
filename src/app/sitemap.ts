import type { MetadataRoute } from "next";
import { languageAlternates, LOCALE_ORDER, LOCALES, localePath } from "@/content";
import { SITE_URL } from "@/lib/site";

const absolute = (languages: Record<string, string> | undefined) =>
  languages && Object.fromEntries(Object.entries(languages).map(([lang, path]) => [lang, `${SITE_URL}${path}`]));

/**
 * Public pages only; /admin, /api and the thank-you pages are deliberately absent. A language
 * appears here only once its translation is reviewed (see src/content/index.ts).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const homes: MetadataRoute.Sitemap = LOCALE_ORDER.filter((locale) => LOCALES[locale].reviewed).map((locale) => {
    const languages = absolute(languageAlternates("/"));
    return {
      url: `${SITE_URL}${localePath(locale, "/")}`,
      changeFrequency: "weekly",
      priority: 1,
      ...(languages ? { alternates: { languages } } : {}),
    };
  });
  return [...homes, { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 }];
}
