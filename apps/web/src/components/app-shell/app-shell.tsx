'use client';

import { ArrowLeft, LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type * as React from 'react';
import { signOut } from '@/app/acceso/actions';
import { BrandSymbol } from '@/components/brand/brand-mark';
import { Icon } from '@/components/icon';
import type { AppRole } from '@/lib/auth/roles';
import { moduleFrameForPath } from '@/lib/navigation';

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
 * Application frame. Home: top bar with brand, greeting, today's date, user and sign-out.
 * Inside a module: only the back arrow (one level up) and the module name, centered.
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
  const frame = moduleFrameForPath(pathname);
  const firstName = user.fullName.split(' ')[0] || user.email;

  return (
    <div className="flex min-h-dvh flex-col bg-li-fog">
      <a
        href="#contenido"
        className="sr-only z-[100] bg-li-yellow px-4 py-3 font-bold text-li-deep focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-20 border-b border-li-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] w-full max-w-app items-center gap-3 px-4 sm:h-20 sm:px-6 lg:h-16 lg:max-w-none">
          {frame ? (
            <>
              <Link
                href={frame.backHref}
                className="grid size-11 shrink-0 place-items-center border border-li-line text-li-blue lg:size-9 transition-colors duration-200 hover:border-li-blue hover:bg-li-fog"
              >
                <Icon icon={ArrowLeft} size={20} />
                <span className="sr-only">Volver</span>
              </Link>
              <p className="min-w-0 flex-1 truncate text-center font-mono text-[13px] font-semibold tracking-[0.12em] text-li-deep uppercase sm:text-[14px]">
                {frame.title}
              </p>
              {/* Same width as the arrow, so the title sits in the middle of the bar. */}
              <span aria-hidden className="size-11 shrink-0 lg:size-9" />
            </>
          ) : (
            <>
              <Link
                href="/inicio"
                className="grid size-11 shrink-0 place-items-center bg-li-deep text-white sm:size-12 lg:size-10"
                aria-label="Logística Integral, ir al inicio"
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
                  className="grid size-10 place-items-center bg-li-blue font-mono text-[12px] text-white lg:size-9"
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
                    className="grid size-11 place-items-center text-li-blue hover:bg-li-fog lg:size-9"
                    title="Cerrar sesión"
                  >
                    <Icon icon={LogOut} size={20} />
                    <span className="sr-only">Salir</span>
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </header>

      <main id="contenido" className="mx-auto w-full max-w-app flex-1 px-4 py-6 sm:px-6 lg:px-16">
        {children}
      </main>

      <footer className="border-t border-li-line bg-white">
        <div className="mx-auto flex w-full max-w-app flex-wrap items-center justify-between gap-2 px-4 py-4 text-[13px] text-li-muted sm:px-6 lg:max-w-none">
          <span>Logística Integral</span>
          <span className="font-mono text-[11px] tracking-[0.08em] uppercase">
            Etapa 1 · datos de prueba
          </span>
        </div>
      </footer>
    </div>
  );
}
