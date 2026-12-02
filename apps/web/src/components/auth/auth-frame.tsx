import type * as React from 'react';
import { BrandMark } from '@/components/brand/brand-mark';

/** Sign-in pages: brand panel (desktop) + one focused form. */
export function AuthFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(420px,1fr)_minmax(480px,560px)]">
      <aside className="relative hidden overflow-hidden bg-li-deep text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:48px_48px]"
        />
        <BrandMark tone="dark" className="relative" />
        <div className="relative">
          <span className="li-eyebrow text-li-yellow">Etapa 1 · Empresas del grupo</span>
          <p className="mt-5 font-display text-[56px] leading-[0.92] tracking-[-0.04em]">
            FLETES EN <em className="text-li-yellow not-italic">CONTROL.</em>
          </p>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#d8e0ee]">
            Planeación y ejecución de fletes para Odessa y Global Trade / Construnova.
          </p>
        </div>
        <span className="relative font-mono text-[11px] tracking-[0.08em] text-[#9cacc9]">
          ACCESO SOLO CON INVITACIÓN
        </span>
      </aside>
      <div className="flex flex-col">
        <header className="bg-li-deep px-5 py-4 lg:hidden">
          <BrandMark tone="dark" />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AuthHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}): React.JSX.Element {
  return (
    <div className="mb-8">
      <span className="li-eyebrow text-li-blue">{eyebrow}</span>
      <h1 className="mt-3 font-display text-[32px] leading-[1.05] tracking-[-0.03em] text-li-deep">
        {title}
      </h1>
      {description && <p className="mt-3 text-sm leading-relaxed text-li-muted">{description}</p>}
    </div>
  );
}
