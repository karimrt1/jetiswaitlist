import type { Content } from "@/content";
import { CONTACTS } from "@/lib/site";

export function SiteFooter({ t }: { t: Content["footer"] }) {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div>
          <p className="logo logo--footer">JETIS</p>
          <p className="footer__disclaimer">{t.disclaimer}</p>
        </div>
        <div>
          <h2 className="footer__heading">{t.contacts}</h2>
          <ul className="footer__list">
            <li>
              <a href={`tel:${CONTACTS.phone}`}>{CONTACTS.phoneDisplay}</a>
            </li>
            <li>
              <a href={`mailto:${CONTACTS.email}`}>{CONTACTS.email}</a>
            </li>
            <li>
              <a href={CONTACTS.instagramUrl} target="_blank" rel="noopener noreferrer">
                Instagram @{CONTACTS.instagram}
              </a>
            </li>
            <li>
              {/* The policy exists in Russian only for now. */}
              <a href="/privacy" hrefLang="ru">
                {t.privacy}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="container footer__bottom">
        © {new Date().getFullYear()} {t.rights}
      </div>
    </footer>
  );
}
