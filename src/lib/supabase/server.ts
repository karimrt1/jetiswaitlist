import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env";

/**
 * Client acting as the signed-in admin: RLS decides what it can see. Used by /admin only.
 * The browser never talks to Supabase directly; sign-in happens in server actions.
 */
export async function createUserClient() {
  const cookieStore = await cookies();
  return createServerClient(serverEnv.supabaseUrl, serverEnv.supabasePublishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Component render: cookies are read-only. The proxy refreshes the session.
        }
      },
    },
  });
}

/**
 * Service-role client. Its only job is calling submit_waitlist_lead() from the public form
 * endpoint; never use it for admin reads, and never import it from a client component.
 */
export function createServiceClient() {
  return createSupabaseClient(serverEnv.supabaseUrl, serverEnv.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
