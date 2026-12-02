import type * as React from 'react';
import { AppShell } from '@/components/app-shell/app-shell';
import { primaryRoleLabel } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { countryTimeZone } from '@/lib/catalog/data';
import { createClient } from '@/lib/supabase/server';

// Pages below always depend on the signed-in user.
export const dynamic = 'force-dynamic';

/** "miércoles, 2 de diciembre" in the country's zone. */
function todayLabel(timeZone: string): string {
  return new Intl.DateTimeFormat('es-HN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone,
  }).format(new Date());
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.JSX.Element> {
  const user = await requireUser();
  const supabase = await createClient();
  const timeZone = supabase ? await countryTimeZone(supabase) : null;
  return (
    <AppShell
      user={{
        fullName: user.fullName,
        email: user.email,
        roleLabel: primaryRoleLabel(user.roles),
        roles: user.roles,
      }}
      today={timeZone ? todayLabel(timeZone) : ''}
    >
      {children}
    </AppShell>
  );
}
