import type { Metadata } from "next";
import { ThanksView } from "@/components/ThanksView";
import { getContent } from "@/content";

// Landing spot for the no-JavaScript form fallback. Not for search engines.
export const metadata: Metadata = {
  title: getContent("ru").thanks.metaTitle,
  robots: { index: false, follow: false },
};

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <ThanksView locale="ru" failed={status === "error"} />;
}
