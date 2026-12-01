import { CheckCircle2, CircleDashed, Truck } from 'lucide-react';
import type * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const MILESTONES: { code: string; label: string; done: boolean }[] = [
  { code: 'H0', label: 'Fundación técnica: monorepo, base de datos local, CI', done: true },
  { code: 'H0b', label: 'Prueba comparativa de motores de optimización', done: false },
  { code: 'H1', label: 'Catálogos, roles y permisos', done: false },
];

export function HomeContent(): React.JSX.Element {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:py-16">
      <header className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Truck aria-hidden className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Logística Integral</h1>
          <p className="text-muted-foreground">Planeación y ejecución de fletes</p>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Etapa 1 · Empresas del grupo</CardTitle>
          <CardDescription>
            Servicio a Odessa y Global Trade / Construnova con flota propia en Cortés y El Progreso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3" aria-label="Avance por hito">
            {MILESTONES.map((m) => (
              <li key={m.code} className="flex items-start gap-3">
                {m.done ? (
                  <CheckCircle2
                    aria-label="Completado"
                    className="mt-0.5 size-5 shrink-0 text-primary"
                  />
                ) : (
                  <CircleDashed
                    aria-label="Pendiente"
                    className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                  />
                )}
                <span>
                  <strong className="mr-2">{m.code}</strong>
                  {m.label}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button size="lg" disabled>
          Iniciar sesión
        </Button>
        <p className="text-sm text-muted-foreground">El acceso con usuario llega en el hito H1.</p>
      </div>
    </main>
  );
}
