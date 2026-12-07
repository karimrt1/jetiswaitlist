import { LOCALES } from "@/content";
import { montserrat, roboto } from "@/lib/fonts";
import { rootMetadata, rootViewport } from "@/lib/locale-metadata";
import "../globals.css";

/**
 * Root layout for the Russian site (/, /privacy, /thanks, /admin). Kazakh pages live under
 * app/(kk) with their own root layout so that <html lang> is right for each language.
 */
export const metadata = rootMetadata("ru");
export const viewport = rootViewport;

export default function RussianRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={LOCALES.ru.htmlLang} className={`${roboto.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
