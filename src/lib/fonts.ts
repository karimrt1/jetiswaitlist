import { Montserrat, Roboto } from "next/font/google";

/** Shared by both root layouts (ru and kk). cyrillic-ext covers the Kazakh letters. */
export const roboto = Roboto({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400", "500", "700"],
  variable: "--font-body",
  display: "swap",
});

export const montserrat = Montserrat({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["800", "900"],
  variable: "--font-heading",
  display: "swap",
});
