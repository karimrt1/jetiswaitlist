/**
 * Shared validation for the waitlist form. Runs in the browser (inline errors) and on the
 * server (the only check that counts). No dependencies so the client bundle stays small.
 */

export const ROLES = ["parent", "specialist", "center"] as const;
export type Role = (typeof ROLES)[number];

export const CHANNELS = ["phone", "email"] as const;
export type Channel = (typeof CHANNELS)[number];

export const LIMITS = {
  name: 80,
  organization: 120,
  email: 254,
  phoneRaw: 32,
  utm: 200,
  landingUrl: 500,
  referrer: 300,
} as const;

/** Partner/chat id from ?src= or ?ref=. Kept literally, but only if it has this shape. */
export const SRC_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

// Control characters, zero-width chars and bidi overrides have no place in a name.
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩﻿]/g;

export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(INVISIBLE, "").replace(/\s+/g, " ").trim().slice(0, max);
}

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

export function normalizeEmail(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  if (value.length < 6 || value.length > LIMITS.email) return null;
  return EMAIL.test(value) ? value : null;
}

/**
 * Normalizes to E.164. Kazakhstan numbers are written many ways (8 705…, +7 (705)…,
 * 705…), so a leading 8 or a bare 10-digit number becomes +7. Other countries must be
 * written with their + code.
 */
export function normalizePhone(raw: string): string | null {
  if (raw.length > LIMITS.phoneRaw) return null;
  if (/[^\d\s()+\-.]/.test(raw)) return null;
  const hasPlus = raw.trim().startsWith("+");
  const digits = raw.replace(/\D/g, "");
  let e164: string;
  if (hasPlus) e164 = `+${digits}`;
  else if (digits.length === 11 && (digits.startsWith("8") || digits.startsWith("7")))
    e164 = `+7${digits.slice(1)}`;
  else if (digits.length === 10 && digits.startsWith("7")) e164 = `+7${digits}`;
  else return null;
  // Kazakhstan / Russia: +7 and exactly 10 national digits.
  if (e164.startsWith("+7")) return /^\+7\d{10}$/.test(e164) ? e164 : null;
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

export type FieldErrors = Partial<
  Record<"role" | "name" | "channel" | "contact" | "organization" | "consent", string>
>;

export type LeadInput = {
  role: Role;
  name: string;
  channel: Channel;
  contact: string;
  organization: string | null;
};

/** Inline error texts. Each locale has its own set in src/content (form.errors). */
export type ErrorMessages = {
  role: string;
  nameRequired: string;
  nameTooShort: string;
  /** `{max}` is replaced with the limit. */
  nameTooLong: string;
  nameEncoding: string;
  channel: string;
  phone: string;
  email: string;
  /** `{max}` is replaced with the limit. */
  organizationLong: string;
  consent: string;
};

/** Russian defaults, used by the server and by tests. Keep in sync with ru.form.errors. */
export const MESSAGES: ErrorMessages = {
  role: "Выберите, кто вы",
  nameRequired: "Введите имя",
  nameTooShort: "Имя слишком короткое",
  nameTooLong: "Не больше {max} символов",
  nameEncoding: "Имя содержит нечитаемые символы — введите его ещё раз",
  channel: "Выберите способ связи",
  phone: "Введите номер телефона, например +7 705 123 45 67",
  email: "Введите e-mail, например name@mail.kz",
  organizationLong: "Не больше {max} символов",
  consent: "Нужно согласие, чтобы мы могли сообщить о запуске",
};

const withMax = (message: string, max: number) => message.replace("{max}", String(max));

export function validateLead(
  raw: Record<string, unknown>,
  messages: ErrorMessages = MESSAGES,
): {
  data: LeadInput | null;
  errors: FieldErrors;
} {
  const errors: FieldErrors = {};

  const role = ROLES.includes(raw.role as Role) ? (raw.role as Role) : null;
  if (!role) errors.role = messages.role;

  const name = cleanText(raw.name, LIMITS.name + 1);
  if (!name) errors.name = messages.nameRequired;
  // U+FFFD means the text arrived in a broken encoding; better to ask again than store junk.
  else if (name.includes("�")) errors.name = messages.nameEncoding;
  else if (name.length < 2) errors.name = messages.nameTooShort;
  else if (name.length > LIMITS.name) errors.name = withMax(messages.nameTooLong, LIMITS.name);

  const channel = CHANNELS.includes(raw.channel as Channel) ? (raw.channel as Channel) : null;
  if (!channel) errors.channel = messages.channel;

  const contactRaw = typeof raw.contact === "string" ? raw.contact : "";
  let contact: string | null = null;
  if (channel === "phone") {
    contact = normalizePhone(contactRaw);
    if (!contact) errors.contact = messages.phone;
  } else if (channel === "email") {
    contact = normalizeEmail(contactRaw);
    if (!contact) errors.contact = messages.email;
  }

  // Organization is only meaningful for specialists and centers; parents never send it.
  let organization: string | null = null;
  if (role && role !== "parent") {
    const org = cleanText(raw.organization, LIMITS.organization + 1);
    if (org.length > LIMITS.organization) errors.organization = withMax(messages.organizationLong, LIMITS.organization);
    else organization = org || null;
  }

  if (raw.consent !== true) errors.consent = messages.consent;

  if (Object.keys(errors).length > 0 || !role || !channel || !contact) {
    return { data: null, errors };
  }
  return { data: { role, name, channel, contact, organization }, errors };
}

// ---------------------------------------------------------------------------------------
// Attribution
// ---------------------------------------------------------------------------------------

export const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export type Attribution = Partial<Record<UtmKey, string>> & {
  src?: string;
  landing_url?: string;
  referrer?: string;
  first_touch_at?: string;
  last_touch_at?: string;
};

const UTM_VALUE = /^[\p{L}\p{N} ._\-+:/%|]+$/u;

function cleanUtm(value: unknown): string | undefined {
  const text = cleanText(value, LIMITS.utm);
  return text && UTM_VALUE.test(text) ? text : undefined;
}

function cleanIso(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 40) return undefined;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return undefined;
  // Reject timestamps from the future or older than a year.
  const now = Date.now();
  if (time > now + 5 * 60_000 || time < now - 366 * 86_400_000) return undefined;
  return new Date(time).toISOString();
}

/** Keeps only origin + path, so a referrer's query string (which may hold PII) is dropped. */
export function originAndPath(value: unknown, max: number): string | undefined {
  if (typeof value !== "string" || !value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return `${url.origin}${url.pathname}`.slice(0, max);
  } catch {
    return undefined;
  }
}

/** Server-side sanitising of the attribution object the browser sends. */
export function sanitizeAttribution(raw: unknown): Attribution {
  if (!raw || typeof raw !== "object") return {};
  const input = raw as Record<string, unknown>;
  const out: Attribution = {};
  for (const key of UTM_KEYS) {
    const value = cleanUtm(input[key]);
    if (value) out[key] = value;
  }
  if (typeof input.src === "string" && SRC_PATTERN.test(input.src)) out.src = input.src;
  if (typeof input.landing_url === "string") {
    const value = cleanText(input.landing_url, LIMITS.landingUrl);
    // Landing URL is rebuilt by the client from path + whitelisted params only.
    if (value.startsWith("/")) out.landing_url = value;
  }
  const referrer = originAndPath(input.referrer, LIMITS.referrer);
  if (referrer) out.referrer = referrer;
  const first = cleanIso(input.first_touch_at);
  const last = cleanIso(input.last_touch_at);
  if (first) out.first_touch_at = first;
  if (last) out.last_touch_at = last;
  return out;
}

/**
 * The single "source" label shown in the admin: utm_source, else the partner id, else the
 * referring host, else direct/unknown. Never invented.
 */
export function deriveSource(a: Attribution, ownHost?: string): string {
  if (a.utm_source) return a.utm_source;
  if (a.src) return `src:${a.src}`;
  if (a.referrer) {
    try {
      const host = new URL(a.referrer).hostname.replace(/^www\./, "");
      if (host && host !== ownHost) return `ref:${host}`;
    } catch {
      /* fall through */
    }
  }
  return "direct/unknown";
}
