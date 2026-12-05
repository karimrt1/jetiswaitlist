import Link from "next/link";
import type { Content } from "@/content";

export function SiteHeader({ t, ctaHref = "/#join" }: { t: Content["header"]; ctaHref?: string }) {
  return (
    <header className="header">
      <div className="container header__inner">
        <Link href="/" className="logo" aria-label="Jetis — на главную">
          JETIS
        </Link>
        <div className="header__right">
          <div className="lang" role="group" aria-label={t.langLabel}>
            <span className="lang__item lang__item--active" aria-current="true">
              RU
            </span>
            <span className="lang__sep" aria-hidden="true">
              /
            </span>
            {/* Kazakh is not translated yet: shown as "soon", not as a working link. */}
            <span className="lang__item lang__item--soon" lang="kk" title={t.kkSoon}>
              ҚАЗ<span className="lang__soon" aria-hidden="true">скоро</span>
              <span className="sr-only">{t.kkSoon}</span>
            </span>
          </div>
          <a href={ctaHref} className="btn btn--primary btn--sm">
            {t.cta}
          </a>
        </div>
      </div>
    </header>
  );
}
