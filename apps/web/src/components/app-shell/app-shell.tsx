'use client';

import { ChevronRight, LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type * as React from 'react';
import { signOut } from '@/app/acceso/actions';
import { BrandSymbol } from '@/components/brand/brand-mark';
import { Icon } from '@/components/icon';
import type { AppRole } from '@/lib/auth/roles';
import { NAV_GROUPS, navItemForPath } from '@/lib/navigation';

export interface ShellUser {
  fullName: string;
  email: string;
  roleLabel: string;
  roles: AppRole[];
}

function initials(name: string, email: string): string {
  const parts = (name || email).split(/[^\p{L}]+/u).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

/**
 * Application frame: top bar (brand, greeting with today's date, user and sign-out), a
 * path back to the modules on inner pages, and a footer. Modules live on the home page.
 */
export function AppShell({
  user,
  today,
  children,
}: {
  user: ShellUser;
  /** Today's date in the country's zone, already formatted ("miércoles, 2 de diciembre"). */
  today: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const pathname = usePathname();
  const active = navItemForPath(pathname);
  const activeGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.id === active?.id));
  const firstName = user.fullName.split(' ')[0] || user.email;
  const onHome = !active || active.id === 'inicio';

  return (
    <div className="flex min-h-dvh flex-col bg-li-fog">
      <a
        href="#contenido"
        className="sr-only z-[100] bg-li-yellow px-4 py-3 font-bold text-li-deep focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-20 border-b border-li-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
          <Link
            href="/inicio"
            className="grid size-11 shrink-0 place-items-center bg-li-deep text-white sm:size-12"
            aria-label="Logística Integral, ir a los módulos"
          >
            <BrandSymbol size={26} />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-li-deep sm:text-[17px]">
              Hola, {firstName}
            </p>
            <p className="truncate text-[12px] text-li-muted sm:text-[13px]">{today}</p>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <div
              aria-hidden
              className="grid size-10 place-items-center bg-li-blue font-mono text-[12px] text-white"
            >
              {initials(user.fullName, user.email)}
            </div>
            <div className="hidden min-w-0 flex-col sm:flex">
              <b className="truncate text-[13px] text-li-deep">{user.fullName || user.email}</b>
              <span className="text-[12px] text-li-muted">{user.roleLabel}</span>
            </div>
            <form action={signOut} className="border-l border-li-line pl-1 sm:pl-2">
              <button
                type="submit"
                className="grid size-11 place-items-center text-li-blue hover:bg-li-fog"
                title="Cerrar sesión"
              >
                <Icon icon={LogOut} size={20} />
                <span className="sr-only">Salir</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main
        id="contenido"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        {!onHome && active && (
          <nav
            aria-label="Ruta"
            className="mb-5 flex flex-wrap items-center gap-2 font-mono text-[12px] tracking-[0.06em] text-li-muted uppercase"
          >
            <Link
              href="/inicio"
              className="font-semibold text-li-blue underline-offset-4 hover:underline"
            >
              Módulos
            </Link>
            {activeGroup && (
              <>
                <Icon icon={ChevronRight} size={16} />
                <span>{activeGroup.label}</span>
              </>
            )}
            <Icon icon={ChevronRight} size={16} />
            <Link
              href={active.href}
              aria-current="page"
              className="font-semibold text-li-deep underline-offset-4 hover:underline"
            >
              {active.label}
            </Link>
          </nav>
        )}
        {children}
      </main>

      <footer className="border-t border-li-line bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[13px] text-li-muted sm:px-6 lg:px-8">
          <span>Logística Integral</span>
          <span className="font-mono text-[11px] tracking-[0.08em] uppercase">
            Etapa 1 · datos de prueba
          </span>
        </div>
      </footer>
    </div>
  );
}
