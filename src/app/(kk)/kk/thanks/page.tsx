import type { Metadata } from "next";
import { ThanksView } from "@/components/ThanksView";
import { getContent } from "@/content";

// Landing spot for the no-JavaScript form fallback on /kk. Not for search engines.
export const metadata: Metadata = {
  title: getContent("kk").thanks.metaTitle,
  robots: { index: false, follow: false },
};

export default async function KazakhThanksPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <ThanksView locale="kk" failed={status === "error"} />;
}
