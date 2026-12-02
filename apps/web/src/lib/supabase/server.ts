import type { Database } from '@li/db-types';
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { supabaseConfig } from '@/lib/env';

export type AppSupabaseClient = SupabaseClient<Database>;

/**
 * Supabase client for Server Components, Server Actions and Route Handlers. Uses the
 * publishable key + the user's session cookie, so every query runs under RLS as that user.
 * Returns null when the deployment has no Supabase configuration (callers fail closed).
 */
export async function createClient(): Promise<AppSupabaseClient | null> {
  const config = supabaseConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient<Database>(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet)
            cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}
