import type { Database } from '@li/db-types';
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isPublicPath, signInPathFor } from '@/lib/auth/paths';
import { supabaseConfig } from '@/lib/env';

/**
 * Refreshes the session cookie on every request and sends signed-out visitors of protected
 * pages to the sign-in page. Authorization itself is enforced by RLS and by each page; this
 * is only the first gate.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const config = supabaseConfig();
  if (!config) {
    return isPublicPath(pathname)
      ? NextResponse.next({ request })
      : NextResponse.redirect(new URL(signInPathFor(pathname + search), request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet)
          response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Nothing may run between createServerClient and getClaims (session refresh).
  const { data } = await supabase.auth.getClaims();
  const signedIn = typeof data?.claims.sub === 'string';

  if (!signedIn && !isPublicPath(pathname)) {
    const redirect = NextResponse.redirect(new URL(signInPathFor(pathname + search), request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}
