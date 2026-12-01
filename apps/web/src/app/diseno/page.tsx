import { ArrowRight, Package, Plus, Search, Truck, Warehouse } from 'lucide-react';
import type { Metadata } from 'next';
import type * as React from 'react';
import { BrandMark } from '@/components/brand/brand-mark';
import { Icon } from '@/components/icon';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { KpiCard } from '@/components/ui/kpi-card';
import { SectionTitle } from '@/components/ui/section-title';
import { StatusBadge } from '@/components/ui/status-badge';
import { Timeline } from '@/components/ui/timeline';

export const metadata: Metadata = { title: 'Sistema de diseño' };

const COLORS: [string, string, string][] = [
  ['Institucional 700', '#12306B', 'bg-li-blue text-white'],
  ['Acento 500 · acción', '#FFB81C', 'bg-li-yellow text-li-deep'],
  ['Profundo 900', '#0A1C42', 'bg-li-deep text-white'],
  ['Niebla 100', '#E3EAF5', 'bg-li-mist text-li-deep'],
  ['Superficie', '#F4F6F9', 'bg-li-fog text-li-deep'],
];

function Block({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section className="grid gap-4 border-t border-border py-8">
      <h3 className="li-label">{title}</h3>
      {children}
    </section>
  );
}

/** Living reference of the implemented components (design system v1.0). */
export default function DesignSystemPage(): React.JSX.Element {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 lg:px-20">
      <BrandMark />
      <SectionTitle
        className="mt-10"
        eyebrow="Sistema de diseño · v1.0"
        title="Componentes implementados"
        description="Referencia viva de los componentes del producto. Fuente: sistema de diseño de Logística Integral."
      />

      <Block title="Color">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {COLORS.map(([name, hex, cls]) => (
            <div key={hex} className={`flex min-h-24 flex-col justify-end p-3 ${cls}`}>
              <span className="font-mono text-[11px] uppercase">{name}</span>
              <span className="font-mono text-xs">{hex}</span>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Tipografía">
        <p className="font-display text-5xl leading-none text-li-deep">CONTROL DE PUNTA A PUNTA</p>
        <p className="max-w-2xl text-base">
          Archivo para la interfaz: lenguaje concreto, verbos de acción y cifras verificables.
        </p>
        <p className="font-mono text-sm text-li-deep">
          PEDIDO ODS-1001 · PESO 9,500 KG · ETA 03 DIC · 14:30
        </p>
      </Block>

      <Block title="Acciones">
        <div className="flex flex-wrap gap-3">
          <Button>
            Crear viaje <Icon icon={Plus} size={16} />
          </Button>
          <Button variant="secondary">Asignar camión</Button>
          <Button variant="outline">
            Ver detalle <Icon icon={ArrowRight} size={16} />
          </Button>
          <Button variant="text">Cancelar</Button>
          <Button disabled>Procesando…</Button>
          <Button variant="destructive">Cancelar viaje</Button>
          <Button variant="outline" size="icon" aria-label="Buscar">
            <Icon icon={Search} size={20} />
          </Button>
        </div>
      </Block>

      <Block title="Estados">
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="neutral">Programado</StatusBadge>
          <StatusBadge tone="info">En ruta</StatusBadge>
          <StatusBadge tone="success">Entregado</StatusBadge>
          <StatusBadge tone="warning">Demora</StatusBadge>
          <StatusBadge tone="danger">Incidencia</StatusBadge>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Alert tone="info" title="Plan pendiente de aprobación">
            El plan del 03 dic tiene 14 viajes listos para revisar.
          </Alert>
          <Alert tone="warning" title="Capacidad por confirmar">
            El camión PRUEBA-10A queda al 94 % de su capacidad de peso.
          </Alert>
          <Alert tone="success" title="Plan publicado">
            Los 8 choferes recibieron su plan del día.
          </Alert>
          <Alert tone="danger" title="No se pudo publicar el plan">
            El viaje 3 de PRUEBA-12A excede el peso permitido. Ajusta la carga y vuelve a intentar.
          </Alert>
        </div>
      </Block>

      <Block title="Entrada de datos">
        <div className="grid gap-5 md:grid-cols-3">
          <Field label="Empresa">
            <Input defaultValue="Odessa" />
          </Field>
          <Field label="Peso del pedido (kg)" hint="Se calcula con el catálogo de productos.">
            <Input inputMode="decimal" defaultValue="9500" />
          </Field>
          <Field label="RTN" error="Ingresa un RTN de 14 dígitos, sin guiones.">
            <Input defaultValue="0801-1990" />
          </Field>
          <Field label="Referencia">
            <Input value="Generada automáticamente" disabled readOnly />
          </Field>
          <Field label="Instrucciones de entrega" optional className="md:col-span-2">
            <Textarea defaultValue="Entregar en la bodega 2. Solicitar firma y foto del receptor." />
          </Field>
        </div>
      </Block>

      <Block title="Contenedores">
        <div className="grid gap-3 md:grid-cols-3">
          <KpiCard
            label="Camiones disponibles"
            value="8"
            note="2 en mantenimiento mañana"
            icon={Truck}
          />
          <KpiCard
            label="Utilización de carga"
            value="86.4"
            unit="%"
            note="Promedio de viajes del plan"
            icon={Package}
          />
          <Card accent>
            <CardHeader>
              <CardTitle>Fábrica Odessa (Choloma)</CardTitle>
              <CardDescription>Montacargas · carga en 20 min · 07:00–17:00</CardDescription>
            </CardHeader>
          </Card>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Timeline
            items={[
              { title: 'Salida de origen', detail: 'Fábrica Odessa · 08:24', state: 'done' },
              { title: 'En tránsito', detail: 'CA-5 · hace 12 min', state: 'current' },
              { title: 'Llegada a destino', detail: 'Estimada · 14:30', state: 'pending' },
            ]}
          />
          <EmptyState
            icon={Warehouse}
            title="Aún no hay sitios registrados"
            description="Registra el primer origen para empezar a planear viajes."
            action={
              <Button>
                Registrar sitio <Icon icon={Plus} size={16} />
              </Button>
            }
          />
        </div>
      </Block>
    </main>
  );
}
