import { getContent, type Locale } from "@/content";
import { CornerArcs, Icon } from "@/components/Decor";
import { PartnerButtons } from "@/components/PartnerButtons";
import { PhoneMockup } from "@/components/PhoneMockup";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WaitlistForm } from "@/components/WaitlistForm";
import { SITE_URL } from "@/lib/site";

const PROBLEM_ICONS = ["compass", "calendar", "eye"] as const;
const SOLUTION_ICONS = ["puzzle", "clock", "chart"] as const;
const STEP_ICONS = ["form", "play", "list", "star", "report"] as const;

/** The whole landing page in one language. Rendered by / (ru) and /kk (kk). */
export function LandingPage({ locale }: { locale: Locale }) {
  const t = getContent(locale);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: t.faq.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Jetis",
    url: SITE_URL,
    sameAs: ["https://www.instagram.com/_jetis_/"],
  };

  return (
    <>
      <a href="#join" className="skip-link">
        {t.page.skipLink}
      </a>
      <SiteHeader t={t.header} locale={locale} ctaHref="#join" />

      <main>
        {/* 1. Hero */}
        <section className="hero" aria-labelledby="hero-title">
          <CornerArcs position="tl" />
          <CornerArcs position="br" />
          <div className="container hero__inner">
            <div className="hero__text">
              <p className="badge">{t.hero.badge}</p>
              <h1 id="hero-title" className="hero__title">
                {t.hero.title}
              </h1>
              <p className="hero__subtitle">{t.hero.subtitle}</p>
              <div className="hero__actions">
                <a href="#join" className="btn btn--primary btn--lg">
                  {t.hero.cta}
                </a>
                <a href="#how" className="btn btn--outline-light btn--lg">
                  {t.hero.secondary}
                </a>
              </div>
              <p className="hero__note">{t.hero.note}</p>
            </div>
            <PhoneMockup t={t.mockup} caption={t.hero.mockupCaption} />
          </div>
        </section>

        {/* 2. Problem */}
        <section className="section section--light" aria-labelledby="problem-title">
          <div className="container">
            <h2 id="problem-title" className="section__title">
              {t.problem.title}
            </h2>
            <p className="section__intro">{t.problem.intro}</p>
            <ul className="cards">
              {t.problem.cards.map((card, i) => (
                <li key={card.title} className="card">
                  <span className="card__icon card__icon--muted">
                    <Icon name={PROBLEM_ICONS[i] ?? "compass"} />
                  </span>
                  <h3 className="card__title">{card.title}</h3>
                  <p className="card__text">{card.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 3. Solution */}
        <section className="section section--blue" aria-labelledby="solution-title">
          <CornerArcs position="tr" />
          <div className="container">
            <h2 id="solution-title" className="section__title section__title--yellow">
              {t.solution.title}
            </h2>
            <p className="section__intro section__intro--light">{t.solution.intro}</p>
            <ul className="cards">
              {t.solution.cards.map((card, i) => (
                <li key={card.title} className="card">
                  <span className="card__icon">
                    <Icon name={SOLUTION_ICONS[i] ?? "puzzle"} />
                  </span>
                  <h3 className="card__title">{card.title}</h3>
                  <p className="card__text">{card.text}</p>
                  <span className="card__tag">{t.page.plannedTag}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4. How it works */}
        <section id="how" className="section section--light" aria-labelledby="how-title">
          <div className="container">
            <h2 id="how-title" className="section__title">
              {t.how.title}
            </h2>
            <ol className="steps">
              {t.how.steps.map((step, i) => (
                <li key={step.title} className="step">
                  <span className="step__icon">
                    <Icon name={STEP_ICONS[i] ?? "form"} />
                  </span>
                  <span className="step__num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3 className="step__title">{step.title}</h3>
                  <p className="step__text">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 5. Partners */}
        <section className="section section--blue partners" aria-labelledby="partners-title">
          <CornerArcs position="bl" />
          <div className="container partners__inner">
            <div>
              <h2 id="partners-title" className="section__title section__title--yellow">
                {t.partners.title}
              </h2>
              <p className="section__intro section__intro--light">{t.partners.text}</p>
            </div>
            <PartnerButtons specialist={t.partners.specialist} center={t.partners.center} />
          </div>
        </section>

        {/* 6. Form */}
        <section id="join" className="section section--form" aria-labelledby="join-title">
          <div className="container container--narrow">
            <div className="form-card">
              <h2 id="join-title" className="form-card__title">
                {t.form.title}
              </h2>
              <p className="form-card__subtitle">{t.form.subtitle}</p>
              <WaitlistForm t={t.form} locale={locale} />
            </div>
          </div>
        </section>

        {/* 7. FAQ */}
        <section className="section section--light" aria-labelledby="faq-title">
          <div className="container container--narrow">
            <h2 id="faq-title" className="section__title">
              {t.faq.title}
            </h2>
            <div className="faq">
              {t.faq.items.map((item) => (
                <details key={item.q} className="faq__item">
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter t={t.footer} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([orgJsonLd, faqJsonLd]).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
