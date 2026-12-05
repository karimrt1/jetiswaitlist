import "server-only";
import { createHmac } from "node:crypto";

/**
 * Server-only configuration. Nothing here may be prefixed NEXT_PUBLIC_, and nothing here is
 * read by client components. Missing values throw on first use, not at import, so the public
 * landing page can still be built and previewed without a database.
 */
function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

/** Variables the form endpoint cannot work without. */
const REQUIRED_FOR_FORM = ["SUPABASE_URL", "SUPABASE_SECRET_KEY"] as const;
/** Variables the admin area cannot work without. */
const REQUIRED_FOR_ADMIN = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"] as const;

/** Names (never values) of missing variables, for logs and diagnostics. */
export function missingEnv(scope: "form" | "admin"): string[] {
  const names = scope === "form" ? REQUIRED_FOR_FORM : REQUIRED_FOR_ADMIN;
  return names.filter((name) => !process.env[name]?.trim());
}

export const serverEnv = {
  get supabaseUrl() {
    return required("SUPABASE_URL");
  },
  /** Publishable (anon) key: used only for admin sign-in; RLS is the boundary. */
  get supabasePublishableKey() {
    return required("SUPABASE_PUBLISHABLE_KEY");
  },
  /** Secret (service-role) key: used only by the public form endpoint to call one RPC. */
  get supabaseSecretKey() {
    return required("SUPABASE_SECRET_KEY");
  },
  /**
   * HMAC key for hashing client IPs before rate limiting; the raw IP is never stored.
   * IP_HASH_SECRET is optional: without it a key is derived from the Supabase secret key,
   * which is just as secret and always present on a working deployment.
   */
  get ipHashSecret() {
    const explicit = process.env.IP_HASH_SECRET?.trim();
    if (explicit && explicit.length >= 32) return explicit;
    return createHmac("sha256", required("SUPABASE_SECRET_KEY")).update("jetis:ip-hash:v1").digest("hex");
  },
};
