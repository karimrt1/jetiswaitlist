import type { Content, Locale } from "@/content";
import { LOCALE_ORDER, LOCALES, localePath } from "@/content";

/**
 * Language switch links to the same page in the other language. The two languages use
 * separate root layouts (each sets its own <html lang>), so switching is a full page load.
 */
export function SiteHeader({
  t,
  locale,
  ctaHref,
  switchPath = "/",
}: {
  t: Content["header"];
  locale: Locale;
  ctaHref?: string;
  /** Path of the current page without the locale prefix, so the switch stays on it. */
  switchPath?: string;
}) {
  return (
    <header className="header">
      <div className="container header__inner">
        <a href={localePath(locale, "/")} className="logo" aria-label={t.homeLabel}>
          JETIS
        </a>
        <div className="header__right">
          <nav className="lang" aria-label={t.langLabel}>
            {LOCALE_ORDER.map((code, index) => {
              const info = LOCALES[code];
              const active = code === locale;
              return (
                <span key={code} className="lang__entry">
                  {index > 0 && (
                    <span className="lang__sep" aria-hidden="true">
                      /
                    </span>
                  )}
                  {active ? (
                    <span className="lang__item lang__item--active" aria-current="true" lang={info.htmlLang} title={info.name}>
                      {info.label}
                    </span>
                  ) : (
                    <a
                      className="lang__item"
                      href={localePath(code, switchPath)}
                      hrefLang={info.htmlLang}
                      lang={info.htmlLang}
                      title={info.name}
                    >
                      {info.label}
                      <span className="sr-only"> — {info.name}</span>
                    </a>
                  )}
                </span>
              );
            })}
          </nav>
          <a href={ctaHref ?? localePath(locale, "/#join")} className="btn btn--primary btn--sm">
            {t.cta}
          </a>
        </div>
      </div>
    </header>
  );
}
