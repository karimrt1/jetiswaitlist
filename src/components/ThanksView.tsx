import { getContent, localePath, type Locale } from "@/content";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

/** Landing spot for the no-JavaScript form fallback, in the language of the form. */
export function ThanksView({ locale, failed }: { locale: Locale; failed: boolean }) {
  const t = getContent(locale);
  return (
    <>
      <SiteHeader t={t.header} locale={locale} switchPath="/" />
      <main className="page">
        <div className="container container--narrow">
          <div className="prose" role="status">
            <h1>{failed ? t.thanks.failedTitle : t.form.successTitle}</h1>
            <p>{failed ? t.thanks.failedText : t.form.successText}</p>
            <p>
              <a href={localePath(locale, failed ? "/#join" : "/")}>{failed ? t.thanks.backToForm : t.thanks.home}</a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter t={t.footer} />
    </>
  );
}
