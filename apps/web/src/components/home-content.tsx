import Link from 'next/link';
import type * as React from 'react';
import { BrandMark } from '@/components/brand/brand-mark';
import { Button } from '@/components/ui/button';
import { SectionTitle } from '@/components/ui/section-title';
import { Timeline, type TimelineItem } from '@/components/ui/timeline';

const MILESTONES: TimelineItem[] = [
  {
    title: 'H0 · Fundación técnica',
    detail: 'Monorepo, base de datos con permisos, CI y servicios base.',
    state: 'done',
  },
  {
    title: 'H0b · Prueba comparativa de motores',
    detail: 'Código listo; falta la corrida con Google y HERE.',
    state: 'current',
  },
  {
    title: 'H1 · Catálogos, roles y permisos',
    detail: 'Acceso con usuario, flota, sitios, productos y parámetros.',
    state: 'current',
  },
];

export function HomeContent(): React.JSX.Element {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="relative overflow-hidden bg-li-deep text-white">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:48px_48px]"
        />
        <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-8 sm:px-8 sm:py-12 lg:px-20">
          <BrandMark tone="dark" />
          <div className="max-w-3xl">
            <span className="li-eyebrow text-li-yellow">Etapa 1 · Empresas del grupo</span>
            <h1 className="mt-5 font-display text-[clamp(44px,8vw,80px)] leading-[0.92] tracking-[-0.04em]">
              FLETES EN <em className="text-li-yellow not-italic">CONTROL.</em>
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-[#d8e0ee]">
              Planeación y ejecución de fletes para Odessa y Global Trade / Construnova, con flota
              propia en Cortés y El Progreso.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild>
                <Link href="/acceso">Iniciar sesión</Link>
              </Button>
              <p className="text-sm text-[#9cacc9]">
                Acceso solo con invitación del administrador.
              </p>
            </div>
          </div>
        </div>
        <div aria-hidden className="absolute -right-10 -bottom-10 hidden h-48 w-48 lg:block">
          <span className="absolute right-10 bottom-10 block size-0 border-t-[96px] border-r-[96px] border-t-li-yellow border-r-li-yellow border-b-[96px] border-l-[96px] border-b-transparent border-l-transparent" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-8 lg:px-20">
        <SectionTitle
          eyebrow="Avance del proyecto"
          title="Construcción por hitos"
          description="Cada hito termina con pruebas y una demostración antes de pasar al siguiente."
        />
        <Timeline items={MILESTONES} className="mt-8 max-w-xl" />
      </main>

      <footer className="bg-li-deep text-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 lg:px-20">
          <BrandMark tone="dark" compact />
          <span className="font-mono text-[11px] tracking-[0.08em] text-[#9cacc9]">
            ETAPA 1 · DATOS DE PRUEBA
          </span>
        </div>
      </footer>
    </div>
  );
}
