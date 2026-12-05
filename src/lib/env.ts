import "server-only";

/**
 * Server-only configuration. Nothing here may be prefixed NEXT_PUBLIC_, and nothing here is
 * read by client components. Missing values throw on first use, not at import, so the public
 * landing page can still be built and previewed without a database.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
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
  /** HMAC key for hashing client IPs before rate limiting; the raw IP is never stored. */
  get ipHashSecret() {
    const value = required("IP_HASH_SECRET");
    if (value.length < 32) throw new Error("IP_HASH_SECRET must be at least 32 characters");
    return value;
  },
};
