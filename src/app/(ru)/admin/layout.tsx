import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Админ-зона", template: "%s — Jetis admin" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin">{children}</div>;
}
