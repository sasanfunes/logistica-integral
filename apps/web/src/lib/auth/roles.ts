import { Constants, type Enums } from '@li/db-types';

export type AppRole = Enums<'app_role'>;

export const APP_ROLES: readonly AppRole[] = Constants.public.Enums.app_role;

/** Spanish labels shown in the interface. */
export const ROLE_LABELS: Record<AppRole, string> = {
  admin: 'Administrador',
  logistics_manager: 'Gerente de logística',
  planner: 'Planificador',
  driver: 'Chofer',
  helper: 'Ayudante',
  company_viewer: 'Consulta de empresa',
  api_client: 'Integración (API)',
};

/** Operator staff who see every catalog (mirrors private.is_staff()). */
export const STAFF_ROLES: readonly AppRole[] = ['admin', 'logistics_manager', 'planner'];
/** May edit fleet, personnel, network and costs (mirrors the write policies). */
export const FLEET_EDITOR_ROLES: readonly AppRole[] = ['admin', 'logistics_manager'];

// Order used to pick the label shown under the user's name.
const ROLE_PRIORITY: readonly AppRole[] = [
  'admin',
  'logistics_manager',
  'planner',
  'company_viewer',
  'driver',
  'helper',
  'api_client',
];

export function hasAnyRole(userRoles: readonly AppRole[], wanted: readonly AppRole[]): boolean {
  return userRoles.some((r) => wanted.includes(r));
}

export function primaryRoleLabel(userRoles: readonly AppRole[]): string {
  const role = ROLE_PRIORITY.find((r) => userRoles.includes(r));
  return role ? ROLE_LABELS[role] : 'Sin rol asignado';
}

/** What each role can do, shown when assigning roles. */
export const ROLE_HINTS: Record<AppRole, string> = {
  admin: 'Todo, incluidos usuarios, parámetros y productos.',
  logistics_manager: 'Aprueba planes; edita flota, personal, sitios y costos.',
  planner: 'Consulta catálogos y prepara planes.',
  driver: 'Usa la app del chofer.',
  helper: 'Ayudante de carga y descarga.',
  company_viewer: 'Ve solo la información de su empresa.',
  api_client: 'Sistema de pedidos de una empresa (máquina).',
};

/** Roles an administrator assigns from the web (api_client is for machines). */
export const ASSIGNABLE_ROLES: readonly AppRole[] = [
  'admin',
  'logistics_manager',
  'planner',
  'driver',
  'helper',
  'company_viewer',
];
