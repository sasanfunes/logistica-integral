import type * as React from 'react';
import { AppShell } from '@/components/app-shell/app-shell';
import { primaryRoleLabel } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';

// Pages below always depend on the signed-in user.
export const dynamic = 'force-dynamic';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.JSX.Element> {
  const user = await requireUser();
  return (
    <AppShell
      user={{
        fullName: user.fullName,
        email: user.email,
        roleLabel: primaryRoleLabel(user.roles),
        roles: user.roles,
      }}
    >
      {children}
    </AppShell>
  );
}
