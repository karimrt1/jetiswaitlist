import type { Metadata, Viewport } from "next";
import { Montserrat, Roboto } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const roboto = Roboto({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400", "500", "700"],
  variable: "--font-body",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["800", "900"],
  variable: "--font-heading",
  display: "swap",
});

const title = "Jetis — развивающие игры для детей 3–8 лет с ЗПР";
const description =
  "Игры по уровню ребёнка и понятный план на каждый день для родителей. Запишитесь в список ожидания и узнайте о запуске Jetis первыми.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s — ${SITE_NAME}` },
  description,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: "/",
    siteName: SITE_NAME,
    title,
    description,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Jetis — список ожидания" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#1D4ED8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${roboto.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
