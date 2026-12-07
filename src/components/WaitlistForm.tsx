"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Content, Locale } from "@/content";
import { captureAttribution, getAttribution } from "@/lib/attribution-client";
import { LIMITS, validateLead, type Channel, type FieldErrors, type Role } from "@/lib/validation";

export const SELECT_ROLE_EVENT = "jetis:select-role";

type Status = "idle" | "submitting" | "success" | "network" | "rate_limited" | "server";
type Field = keyof FieldErrors;

const FIELD_ORDER: Field[] = ["role", "name", "channel", "contact", "organization", "consent"];

const msSince = (start: number) => Date.now() - start;

export function WaitlistForm({ t, locale }: { t: Content["form"]; locale: Locale }) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  const [role, setRole] = useState<Role>("parent");
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<Channel>("phone");
  const [contact, setContact] = useState("");
  const [organization, setOrganization] = useState("");
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [showAll, setShowAll] = useState(false);
  const [status, setStatus] = useState<Status>("idle");

  const inFlight = useRef(false);
  const mountedAt = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mountedAt.current = Date.now();
    captureAttribution();
    const onSelect = (event: Event) => {
      const next = (event as CustomEvent<Role>).detail;
      if (next === "parent" || next === "specialist" || next === "center") {
        setRole(next);
        setStatus((s) => (s === "success" ? "idle" : s));
      }
    };
    window.addEventListener(SELECT_ROLE_EVENT, onSelect);
    return () => window.removeEventListener(SELECT_ROLE_EVENT, onSelect);
  }, []);

  useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  const values = { role, name, channel, contact, organization, consent };
  const { errors } = validateLead(values, t.errors);
  const visible = (field: Field) => (showAll || touched[field] ? errors[field] : undefined);
  const touch = (field: Field) => () => setTouched((prev) => ({ ...prev, [field]: true }));

  const reset = useCallback(() => {
    setName("");
    setContact("");
    setOrganization("");
    setConsent(false);
    setTouched({});
    setShowAll(false);
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return; // double tap guard

    const { data, errors: current } = validateLead(values, t.errors);
    if (!data) {
      setShowAll(true);
      const first = FIELD_ORDER.find((field) => current[field]);
      requestAnimationFrame(() => {
        const target = first
          ? formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)
          : summaryRef.current;
        target?.focus();
      });
      return;
    }

    inFlight.current = true;
    setStatus("submitting");
    const website = (formRef.current?.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          ...data,
          consent: true,
          website,
          elapsedMs: msSince(mountedAt.current),
          attribution: getAttribution(),
        }),
      });
      if (response.ok) {
        reset();
        setStatus("success");
      } else if (response.status === 429) {
        setStatus("rate_limited");
      } else if (response.status === 422) {
        setShowAll(true);
        setStatus("idle");
      } else {
        setStatus("server");
      }
    } catch {
      setStatus("network");
    } finally {
      inFlight.current = false;
    }
  }

  if (status === "success") {
    return (
      <div className="form-success" role="status">
        <svg className="form-success__icon" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="22" fill="var(--yellow)" />
          <path d="M14 25l7 7 13-15" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h3 ref={successRef} tabIndex={-1}>
          {t.successTitle}
        </h3>
        <p>{t.successText}</p>
        <button type="button" className="btn btn--ghost" onClick={() => setStatus("idle")}>
          {t.successAgain}
        </button>
      </div>
    );
  }

  const submitting = status === "submitting";
  const contactError = visible("contact");
  const hasVisibleErrors = showAll && Object.keys(errors).length > 0;
  const statusMessage =
    status === "network" ? t.networkError : status === "rate_limited" ? t.rateLimited : status === "server" ? t.serverError : "";

  return (
    <form
      ref={formRef}
      className="form"
      method="post"
      action="/api/waitlist"
      noValidate
      onSubmit={onSubmit}
      aria-busy={submitting}
    >
      <div ref={summaryRef} tabIndex={-1} className="form__summary" aria-live="assertive">
        {hasVisibleErrors ? t.errorSummary : ""}
      </div>

      <fieldset className="field">
        <legend className="field__label">{t.roleLegend}</legend>
        <div className="segmented segmented--3">
          {(["parent", "specialist", "center"] as const).map((value, index) => (
            <label key={value} className="segmented__option">
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => setRole(value)}
                data-field={index === 0 ? "role" : undefined}
              />
              <span>{t.roles[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor={id("name")}>
          {t.nameLabel}
        </label>
        <input
          id={id("name")}
          data-field="name"
          className="input"
          name="name"
          type="text"
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="next"
          maxLength={LIMITS.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={touch("name")}
          aria-invalid={Boolean(visible("name"))}
          aria-describedby={visible("name") ? id("name-error") : id("name-hint")}
          required
        />
        {visible("name") ? (
          <p id={id("name-error")} className="field__error">
            {visible("name")}
          </p>
        ) : (
          <p id={id("name-hint")} className="field__hint">
            {t.nameHint}
          </p>
        )}
      </div>

      <fieldset className="field">
        <legend className="field__label">{t.channelLegend}</legend>
        <div className="segmented segmented--2">
          {(["phone", "email"] as const).map((value, index) => (
            <label key={value} className="segmented__option">
              <input
                type="radio"
                name="channel"
                value={value}
                checked={channel === value}
                onChange={() => {
                  setChannel(value);
                  setContact("");
                  setTouched((prev) => ({ ...prev, contact: false }));
                }}
                data-field={index === 0 ? "channel" : undefined}
              />
              <span>{t.channels[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor={id("contact")}>
          {channel === "phone" ? t.phoneLabel : t.emailLabel}
        </label>
        <input
          id={id("contact")}
          key={channel}
          data-field="contact"
          className="input"
          name="contact"
          type={channel === "phone" ? "tel" : "email"}
          inputMode={channel === "phone" ? "tel" : "email"}
          autoComplete={channel === "phone" ? "tel" : "email"}
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          placeholder={channel === "phone" ? t.phonePlaceholder : t.emailPlaceholder}
          maxLength={channel === "phone" ? LIMITS.phoneRaw : LIMITS.email}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          onBlur={touch("contact")}
          aria-invalid={Boolean(contactError)}
          aria-describedby={contactError ? id("contact-error") : undefined}
          required
        />
        {contactError && (
          <p id={id("contact-error")} className="field__error">
            {contactError}
          </p>
        )}
      </div>

      {role !== "parent" && (
        <div className="field">
          <label className="field__label" htmlFor={id("org")}>
            {role === "center" ? t.orgLabelCenter : t.orgLabelSpecialist}{" "}
            <span className="field__optional">({t.optional})</span>
          </label>
          <input
            id={id("org")}
            data-field="organization"
            className="input"
            name="organization"
            type="text"
            autoComplete="organization"
            maxLength={LIMITS.organization}
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            onBlur={touch("organization")}
            aria-invalid={Boolean(visible("organization"))}
            aria-describedby={visible("organization") ? id("org-error") : undefined}
          />
          {visible("organization") && (
            <p id={id("org-error")} className="field__error">
              {visible("organization")}
            </p>
          )}
        </div>
      )}

      {/* Tells the no-JavaScript fallback which language the thank-you page should be in. */}
      <input type="hidden" name="locale" value={locale} />

      {/* Honeypot: hidden from people and screen readers; bots tend to fill every field. */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <div className="field">
        <label className="consent">
          <input
            type="checkbox"
            name="consent"
            data-field="consent"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              setTouched((prev) => ({ ...prev, consent: true }));
            }}
            aria-invalid={Boolean(visible("consent"))}
            aria-describedby={visible("consent") ? id("consent-error") : undefined}
            required
          />
          <span>
            {t.consentBefore}
            <a href="/privacy" hrefLang="ru" target="_blank" rel="noopener">
              {t.consentLink}
            </a>
            {t.consentAfter}
          </span>
        </label>
        {visible("consent") && (
          <p id={id("consent-error")} className="field__error">
            {visible("consent")}
          </p>
        )}
      </div>

      {/* Network / server problems are shown next to the button the person just pressed. */}
      <div className="form__summary" role="alert">
        {statusMessage}
      </div>

      <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
        {submitting && <span className="spinner" aria-hidden="true" />}
        {submitting ? t.submitting : t.submit}
      </button>
      <p className="form__note">{t.privacyNote}</p>
    </form>
  );
}
