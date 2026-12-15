import type { Metadata, Viewport } from "next";
import { getContent, languageAlternates, LOCALES, localePath, type Locale } from "@/content";
import { SITE_NAME, SITE_URL } from "@/lib/site";

/** Root-layout metadata for one language. Unreviewed translations are kept out of search. */
export function rootMetadata(locale: Locale): Metadata {
  const { meta } = getContent(locale);
  const info = LOCALES[locale];
  const home = localePath(locale, "/");
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: meta.title, template: `%s — ${SITE_NAME}` },
    description: meta.description,
    applicationName: SITE_NAME,
    alternates: { canonical: home, languages: languageAlternates("/") },
    openGraph: {
      type: "website",
      locale: info.ogLocale,
      url: home,
      siteName: SITE_NAME,
      title: meta.title,
      description: meta.description,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: meta.ogAlt }],
    },
    twitter: { card: "summary_large_image", title: meta.title, description: meta.description, images: ["/og.png"] },
    formatDetection: { telephone: false, email: false, address: false },
    ...(info.reviewed ? {} : { robots: { index: false, follow: true } }),
  };
}

export const rootViewport: Viewport = {
  themeColor: "#1D4ED8",
  width: "device-width",
  initialScale: 1,
};
