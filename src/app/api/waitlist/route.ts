import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { missingEnv, serverEnv } from "@/lib/env";
import { PRIVACY_POLICY_VERSION } from "@/lib/site";
import { createServiceClient } from "@/lib/supabase/server";
import { deriveSource, sanitizeAttribution, validateLead } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;
/** A human needs longer than this to fill the form; faster means a script. */
const MIN_FILL_MS = 1500;

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** Neutral answer: the same for a new lead, a repeat sign-up and a silently dropped bot. */
function accepted(thanks: string | null, request: NextRequest) {
  if (thanks) return NextResponse.redirect(new URL(thanks, request.url), 303);
  return json({ ok: true });
}

function rejected(thanks: string | null, request: NextRequest, status: number, body: Record<string, unknown>) {
  if (thanks) return NextResponse.redirect(new URL(`${thanks}?status=error`, request.url), 303);
  return json(body, status);
}

/** CSRF: the browser always sends Origin / Sec-Fetch-Site on POST; refuse other sites. */
function isCrossSite(request: NextRequest): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.nextUrl.host;
  } catch {
    return true;
  }
}

function clientIp(request: NextRequest): string {
  // On Vercel x-forwarded-for is set by the platform; the left-most entry is the client.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

/**
 * `thanks` is set only for the no-JavaScript form fallback: the thank-you page to redirect to,
 * in the language of the page the form was on. JSON requests get JSON back (thanks: null).
 */
async function readBody(request: NextRequest): Promise<{ body: Record<string, unknown>; thanks: string | null } | null> {
  const type = request.headers.get("content-type") ?? "";
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;

  if (type.startsWith("application/json")) {
    try {
      const parsed: unknown = JSON.parse(text);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? { body: parsed as Record<string, unknown>, thanks: null }
        : null;
    } catch {
      return null;
    }
  }
  // Fallback when the form is submitted before JavaScript has loaded.
  if (type.startsWith("application/x-www-form-urlencoded")) {
    const form = new URLSearchParams(text);
    return {
      thanks: form.get("locale") === "kk" ? "/kk/thanks" : "/thanks",
      body: {
        role: form.get("role"),
        name: form.get("name"),
        channel: form.get("channel"),
        contact: form.get("contact"),
        organization: form.get("organization"),
        consent: form.get("consent") === "on",
        website: form.get("website"),
      },
    };
  }
  return null;
}

export async function POST(request: NextRequest) {
  if (isCrossSite(request)) return json({ ok: false, error: "forbidden" }, 403);

  const parsed = await readBody(request);
  if (!parsed) return json({ ok: false, error: "bad_request" }, 400);
  const { body, thanks } = parsed;

  // Honeypot: a hidden field people never see. Bots that fill it get a fake success.
  if (typeof body.website === "string" && body.website.trim() !== "") return accepted(thanks, request);
  if (typeof body.elapsedMs === "number" && body.elapsedMs >= 0 && body.elapsedMs < MIN_FILL_MS) {
    return accepted(thanks, request);
  }

  const { data, errors } = validateLead(body);
  if (!data) return rejected(thanks, request, 422, { ok: false, error: "validation", fields: errors });

  const attr = body.attribution && typeof body.attribution === "object" ? (body.attribution as Record<string, unknown>) : {};
  const first = sanitizeAttribution(attr.first);
  const last = sanitizeAttribution(attr.last);
  const ownHost = request.nextUrl.hostname.replace(/^www\./, "");
  const source = deriveSource(first, ownHost);
  const lastSource = attr.last ? deriveSource(last, ownHost) : null;

  const missing = missingEnv("form");
  if (missing.length > 0) {
    // Names only, never values. Shows up in the hosting logs so the fix is obvious.
    console.error("[waitlist] not configured: missing environment variables", { missing });
    return rejected(thanks, request, 503, { ok: false, error: "server" });
  }

  try {
    const ipHash = createHmac("sha256", serverEnv.ipHashSecret).update(clientIp(request)).digest("hex");
    const supabase = createServiceClient();
    const { data: outcome, error } = await supabase.rpc("submit_waitlist_lead", {
      p_ip_hash: ipHash,
      p_role: data.role,
      p_name: data.name,
      p_channel: data.channel,
      p_contact: data.contact,
      p_organization: data.organization,
      p_policy_version: PRIVACY_POLICY_VERSION,
      p_source: source,
      p_last_source: lastSource,
      p_src: first.src ?? null,
      p_utm_source: first.utm_source ?? null,
      p_utm_medium: first.utm_medium ?? null,
      p_utm_campaign: first.utm_campaign ?? null,
      p_utm_content: first.utm_content ?? null,
      p_utm_term: first.utm_term ?? null,
      p_landing_url: first.landing_url ?? null,
      p_referrer: first.referrer ?? null,
      p_first_touch_at: first.first_touch_at ?? null,
      p_last_touch_at: last.last_touch_at ?? first.last_touch_at ?? null,
    });
    if (error) {
      // Log the database error code only: never the request body or the contact.
      console.error("[waitlist] submit failed", { code: error.code });
      return rejected(thanks, request, 500, { ok: false, error: "server" });
    }
    if (outcome === "rate_limited") {
      return rejected(thanks, request, 429, { ok: false, error: "rate_limited" });
    }
    return accepted(thanks, request);
  } catch (error) {
    console.error("[waitlist] submit crashed", {
      name: error instanceof Error ? error.name : "unknown",
      message: error instanceof Error ? error.message.slice(0, 200) : undefined,
    });
    return rejected(thanks, request, 500, { ok: false, error: "server" });
  }
}

export function GET() {
  return json({ ok: false, error: "method_not_allowed" }, 405);
}
