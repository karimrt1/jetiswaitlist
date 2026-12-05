import type { Metadata } from "next";
import { getContent } from "@/content";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

// Landing spot for the no-JavaScript form fallback. Not for search engines.
export const metadata: Metadata = {
  title: "Заявка",
  robots: { index: false, follow: false },
};

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const t = getContent("ru");
  const failed = status === "error";
  return (
    <>
      <SiteHeader t={t.header} />
      <main className="page">
        <div className="container container--narrow">
          <div className="prose" role="status">
            <h1>{failed ? "Заявку не удалось отправить" : t.form.successTitle}</h1>
            <p>
              {failed
                ? "Проверьте, что указали имя, корректный телефон или e-mail и отметили согласие, и попробуйте ещё раз."
                : t.form.successText}
            </p>
            <p>
              <a href={failed ? "/#join" : "/"}>{failed ? "Вернуться к форме" : "На главную"}</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter t={t.footer} />
    </>
  );
}
