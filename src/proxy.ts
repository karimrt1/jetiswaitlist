import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs only for /admin. Refreshes the Supabase session cookie before admin pages render and
 * sends signed-out visitors to the login page. This is an optimistic gate: every admin page,
 * action and route re-checks with requireAdmin(), and RLS is the real boundary.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const isLogin = request.nextUrl.pathname === "/admin/login";
  if (!url || !key) {
    return isLogin ? NextResponse.next() : NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const refreshed: { name: string; value: string; options: CookieOptions }[] = [];
  let cacheHeaders: Record<string, string> = {};
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const cookie of cookiesToSet) {
          request.cookies.set(cookie.name, cookie.value);
          refreshed.push(cookie);
        }
        cacheHeaders = headers;
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  let response: NextResponse;
  if (!signedIn && !isLogin) {
    response = NextResponse.redirect(new URL("/admin/login", request.url));
  } else {
    response = NextResponse.next({ request });
  }
  for (const { name, value, options } of refreshed) response.cookies.set(name, value, options);
  for (const [k, v] of Object.entries(cacheHeaders)) response.headers.set(k, v);
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
