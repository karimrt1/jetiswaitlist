import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { missingEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** Constant-time comparison so the secret can't be guessed byte by byte. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Keep-alive for the free Supabase plan, which pauses a project after about a week without
 * database activity (a paused project means the waitlist form stops accepting sign-ups).
 * Vercel Cron calls this route on the schedule in vercel.json.
 *
 * It sends one tiny request through the Supabase API: a head-only select that returns no rows,
 * so no lead data is read, logged or returned. If CRON_SECRET is set in the hosting settings,
 * Vercel sends it as "Authorization: Bearer <secret>" and other callers get 401.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const auth = request.headers.get("authorization") ?? "";
    if (!sameSecret(auth, `Bearer ${cronSecret}`)) return json({ ok: false, error: "unauthorized" }, 401);
  }

  const missing = missingEnv("form");
  if (missing.length > 0) {
    console.error("[keepalive] not configured: missing environment variables", { missing });
    return json({ ok: false, error: "server" }, 503);
  }

  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from("waitlist_leads").select("id", { head: true }).limit(1);
    if (error) {
      console.error("[keepalive] ping failed", { code: error.code });
      return json({ ok: false, error: "server" }, 500);
    }
    return json({ ok: true });
  } catch (error) {
    console.error("[keepalive] ping crashed", { name: error instanceof Error ? error.name : "unknown" });
    return json({ ok: false, error: "server" }, 500);
  }
}
