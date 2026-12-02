'use client';

import { ChevronRight, LogOut, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as React from 'react';
import { signOut } from '@/app/acceso/actions';
import { BrandMark } from '@/components/brand/brand-mark';
import { Icon } from '@/components/icon';
import type { AppRole } from '@/lib/auth/roles';
import { NAV_GROUPS, navForRoles, navItemForPath } from '@/lib/navigation';
import { cn } from '@/lib/utils';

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

/** Application frame: deep-blue sidebar, sticky top bar, off-canvas menu on phones. */
export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}): React.JSX.Element {
  const pathname = usePathname();
  // The phone menu stays open only on the page where it was opened (closes on navigation).
  const [openedAt, setOpenedAt] = React.useState<string | null>(null);
  const open = openedAt === pathname;
  const setOpen = (value: boolean): void => setOpenedAt(value ? pathname : null);
  const groups = navForRoles(user.roles);
  const active = navItemForPath(pathname);
  const activeGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.id === active?.id));

  // Escape closes the phone menu.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpenedAt(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-dvh bg-li-fog">
      <a
        href="#contenido"
        className="sr-only z-[100] bg-li-yellow px-4 py-3 font-bold text-li-deep focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>

      <aside
        id="menu-principal"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-white/10 bg-li-deep text-white transition-transform duration-200 motion-reduce:transition-none lg:z-30 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-white/12 px-5">
          <Link href="/inicio" aria-label="Logística Integral, ir al inicio">
            <BrandMark tone="dark" />
          </Link>
          <button
            type="button"
            className="grid size-11 place-items-center text-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Cerrar menú"
          >
            <Icon icon={X} />
          </button>
        </div>
        <nav aria-label="Secciones" className="flex-1 overflow-y-auto px-3 py-5">
          {groups.map((group) => (
            <div key={group.label} className="mb-5">
              <span className="mx-3 mb-2 block font-mono text-[11px] tracking-[0.14em] text-[#7183a3] uppercase">
                {group.label}
              </span>
              <ul>
                {group.items.map((item) => {
                  const isActive = item.id === active?.id;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex min-h-11 items-center gap-3 border-l-[3px] px-3 text-[13px] transition-colors duration-200',
                          isActive
                            ? 'border-li-yellow bg-li-yellow/10 text-white [&_svg]:text-li-yellow'
                            : 'border-transparent text-[#b4c0d5] hover:bg-white/6 hover:text-white',
                        )}
                      >
                        <Icon icon={item.icon} size={20} />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <div className="mx-2 mt-2 mb-1 border-l-[3px] border-li-yellow pl-3.5">
            <span className="font-mono text-[11px] tracking-[0.12em] text-li-yellow">ETAPA 1</span>
            <p className="mt-1 text-[12px] leading-snug text-[#c7d0df]">
              Datos de prueba hasta el piloto.
            </p>
          </div>
        </nav>
      </aside>

      {open && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-li-deep/60 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Cerrar menú"
        />
      )}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-li-line bg-white/95 px-3 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            className="grid size-11 place-items-center text-li-blue lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={open}
            aria-controls="menu-principal"
          >
            <Icon icon={Menu} />
          </button>
          <nav
            aria-label="Ruta"
            className="flex min-w-0 items-center gap-2 font-mono text-[11px] tracking-[0.08em] text-[#8792a5] uppercase"
          >
            <span className="hidden sm:inline">Logística Integral</span>
            {activeGroup && activeGroup.label !== 'General' && (
              <>
                <Icon icon={ChevronRight} size={16} className="hidden sm:inline" />
                <span className="hidden truncate md:inline">{activeGroup.label}</span>
              </>
            )}
            {active && (
              <>
                <Icon icon={ChevronRight} size={16} className="hidden sm:inline" />
                <b className="truncate font-semibold text-li-blue">{active.label}</b>
              </>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div
              aria-hidden
              className="grid size-8 place-items-center bg-li-blue font-mono text-[11px] text-white"
            >
              {initials(user.fullName, user.email)}
            </div>
            <div className="hidden min-w-0 flex-col sm:flex">
              <b className="truncate text-[12px] text-li-deep">{user.fullName || user.email}</b>
              <span className="text-[11px] text-li-muted">{user.roleLabel}</span>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                className="ml-1 inline-flex min-h-11 items-center gap-2 px-2 text-[13px] font-bold text-li-blue hover:bg-li-fog"
              >
                <Icon icon={LogOut} size={20} />
                <span className="sr-only md:not-sr-only">Salir</span>
              </button>
            </form>
          </div>
        </header>
        <main id="contenido" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
