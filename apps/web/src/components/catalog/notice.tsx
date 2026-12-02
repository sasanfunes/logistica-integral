import type * as React from 'react';
import { Alert, type AlertTone } from '@/components/ui/alert';

const NOTICES: Record<string, { tone: AlertTone; title: string; body?: string }> = {
  guardado: { tone: 'success', title: 'Guardamos los cambios.' },
  archivado: {
    tone: 'success',
    title: 'Archivamos el registro.',
    body: 'Ya no aparece en las listas ni en la planeación. Puedes restaurarlo desde «Ver archivados».',
  },
  restaurado: { tone: 'success', title: 'Restauramos el registro.' },
  eliminado: { tone: 'success', title: 'Eliminamos el registro.' },
  'en-uso': {
    tone: 'danger',
    title: 'No se puede eliminar: otros registros lo usan.',
    body: 'Si ya no se usa, archívalo en su lugar.',
  },
  'sin-permiso': { tone: 'warning', title: 'No tienes permiso para hacer ese cambio.' },
  error: { tone: 'danger', title: 'No pudimos completar el cambio. Intenta de nuevo.' },
  invitado: {
    tone: 'success',
    title: 'Enviamos la invitación.',
    body: 'El usuario recibirá un correo para crear su contraseña. El enlace vence en 1 hora.',
  },
  desactivado: {
    tone: 'success',
    title: 'Desactivamos el acceso.',
    body: 'El usuario ya no puede iniciar sesión ni ver información.',
  },
  reactivado: { tone: 'success', title: 'Reactivamos el acceso.' },
  'no-se-pudo': { tone: 'danger', title: 'No pudimos cambiar el acceso. Intenta de nuevo.' },
  'no-a-ti-mismo': {
    tone: 'warning',
    title: 'No puedes desactivar tu propio acceso.',
    body: 'Pídele a otro administrador que lo haga.',
  },
};

/** Result of the last action, carried in ?aviso= after a redirect. */
export function Notice({ code }: { code: string | undefined }): React.JSX.Element | null {
  const notice = code ? NOTICES[code] : undefined;
  if (!notice) return null;
  return (
    <Alert tone={notice.tone} title={notice.title} className="mb-5">
      {notice.body}
    </Alert>
  );
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
