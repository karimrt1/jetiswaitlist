import { LOCALES } from "@/content";
import { montserrat, roboto } from "@/lib/fonts";
import { rootMetadata, rootViewport } from "@/lib/locale-metadata";
import "../globals.css";

/** Root layout for the Kazakh site (/kk, /kk/thanks): same look, <html lang="kk">. */
export const metadata = rootMetadata("kk");
export const viewport = rootViewport;

export default function KazakhRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={LOCALES.kk.htmlLang} className={`${roboto.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
