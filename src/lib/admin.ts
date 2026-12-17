import "server-only";
import { redirect } from "next/navigation";
import { createUserClient } from "@/lib/supabase/server";
import { normalizeEmail, normalizePhone } from "@/lib/validation";

export const STATUS_LABELS = {
  new: "Новая",
  contacted: "Связались",
  in_talks: "Переговоры",
  not_relevant: "Неактуально",
  archived: "Архив",
} as const;
export type LeadStatus = keyof typeof STATUS_LABELS;
export const STATUSES = Object.keys(STATUS_LABELS) as LeadStatus[];

export const ROLE_LABELS = { parent: "Родитель", specialist: "Специалист", center: "Центр" } as const;
export type LeadRole = keyof typeof ROLE_LABELS;

export type Lead = {
  id: string;
  created_at: string;
  updated_at: string;
  role: LeadRole;
  contact_name: string;
  channel: "phone" | "email";
  contact: string;
  /** Optional e-mail next to the phone. Older e-mail-only leads have it in `contact`. */
  email: string | null;
  organization: string | null;
  consent_given_at: string;
  consent_policy_version: string;
  source: string;
  src: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  landing_url: string | null;
  referrer: string | null;
  first_touch_at: string | null;
  last_touch_at: string | null;
  last_source: string | null;
  submission_count: number;
  last_submitted_at: string;
  status: LeadStatus;
  notes: string | null;
};

/**
 * Every admin page, route and action starts here. Pages/actions are also protected by RLS:
 * even if this check were skipped, a non-admin session would read zero rows.
 */
export async function requireAdmin() {
  const supabase = await createUserClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/admin/login");

  const { data: isAdmin, error } = await supabase.rpc("is_admin");
  if (error || isAdmin !== true) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=forbidden");
  }
  return { supabase, userId, email: (data.claims.email as string | undefined) ?? null };
}

/** Same check for route handlers, which must answer with a status code instead of a redirect. */
export async function adminOrNull() {
  const supabase = await createUserClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return null;
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return isAdmin === true ? { supabase, userId: data.claims.sub } : null;
}

export function maskContact(channel: "phone" | "email", contact: string): string {
  if (channel === "email") {
    const [user = "", domain = ""] = contact.split("@");
    return `${user.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(user.length - 1, 6)))}@${domain}`;
  }
  return `${contact.slice(0, 5)} ••• •• ${contact.slice(-2)}`;
}

/** wa.me link for an E.164 number: digits only, no plus. */
export function whatsappLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}

/** Contact search is exact-match only, so the list cannot be browsed by partial numbers. */
export function normalizeContactQuery(q: string): { channel: "phone" | "email"; contact: string } | null {
  const trimmed = q.trim();
  if (!trimmed) return null;
  if (trimmed.includes("@")) {
    const email = normalizeEmail(trimmed);
    return email ? { channel: "email", contact: email } : null;
  }
  const phone = normalizePhone(trimmed);
  return phone ? { channel: "phone", contact: phone } : null;
}

export type LeadFilters = {
  role?: LeadRole;
  status?: LeadStatus;
  source?: string;
  from?: string;
  to?: string;
  q?: string;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseFilters(params: Record<string, string | string[] | undefined>): LeadFilters {
  const get = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value.trim() : undefined;
  };
  const role = get("role");
  const status = get("status");
  const from = get("from");
  const to = get("to");
  const source = get("source")?.slice(0, 100);
  const q = get("q")?.slice(0, 254);
  return {
    role: role && role in ROLE_LABELS ? (role as LeadRole) : undefined,
    status: status && status in STATUS_LABELS ? (status as LeadStatus) : undefined,
    from: from && DATE.test(from) ? from : undefined,
    to: to && DATE.test(to) ? to : undefined,
    source: source || undefined,
    q: q || undefined,
  };
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Kazakhstan has been on a single UTC+5 time zone since March 2024. */
const TZ = "+05:00";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyFilters<Q extends { eq: any; ilike: any; gte: any; lt: any; or: any }>(query: Q, f: LeadFilters): Q {
  let q = query;
  if (f.role) q = q.eq("role", f.role);
  if (f.status) q = q.eq("status", f.status);
  if (f.source) q = q.ilike("source", `%${escapeLike(f.source)}%`);
  if (f.from) q = q.gte("created_at", `${f.from}T00:00:00${TZ}`);
  if (f.to) {
    const end = new Date(`${f.to}T00:00:00${TZ}`);
    end.setUTCDate(end.getUTCDate() + 1);
    q = q.lt("created_at", end.toISOString());
  }
  if (f.q) {
    const match = normalizeContactQuery(f.q);
    // An unparseable query matches nothing rather than everything.
    if (!match) q = q.eq("id", "00000000-0000-0000-0000-000000000000");
    // An e-mail can be the main contact (older leads) or the optional extra one. normalizeEmail
    // allows no commas, quotes or brackets, so it is safe inside the filter string.
    else if (match.channel === "email") q = q.or(`email.eq.${match.contact},and(channel.eq.email,contact.eq.${match.contact})`);
    else q = q.eq("channel", match.channel).eq("contact", match.contact);
  }
  return q;
}

export function filtersToSearch(f: LeadFilters, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...f, ...extra })) if (value) params.set(key, String(value));
  const s = params.toString();
  return s ? `?${s}` : "";
}

export function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Almaty",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
