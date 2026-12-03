import {
  Building2,
  CalendarClock,
  Coins,
  Grid3x3,
  IdCard,
  Layers,
  MapPin,
  Package,
  Settings,
  SlidersHorizontal,
  Tags,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { FLEET_EDITOR_ROLES, hasAnyRole, STAFF_ROLES, type AppRole } from '@/lib/auth/roles';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** One line under the title on the module cards. */
  description: string;
  /** Who sees the entry (RLS enforces the same rules on the data). */
  roles: readonly AppRole[];
}

export interface NavGroup {
  label: string;
  items: readonly NavItem[];
}

export const HOME_PATH = '/inicio';
/** Internal module that holds every master-data screen. */
export const ADMIN_PATH = '/administracion';
export const ADMIN_TITLE = 'Panel de administración';

const STAFF_AND_VIEWERS: readonly AppRole[] = [...STAFF_ROLES, 'company_viewer'];

const admin = (slug: string): string => `${ADMIN_PATH}/${slug}`;

/** Screens of the administration panel, by area (the area shows as the page eyebrow). */
export const ADMIN_GROUPS: readonly NavGroup[] = [
  {
    label: 'Red',
    items: [
      {
        id: 'sitios',
        label: 'Sitios',
        href: admin('sitios'),
        icon: MapPin,
        description: 'Fábricas, sucursales, CEDIS y patios donde se carga.',
        roles: STAFF_AND_VIEWERS,
      },
    ],
  },
  {
    label: 'Flota',
    items: [
      {
        id: 'tipos-de-camion',
        label: 'Tipos de camión',
        href: admin('tipos-de-camion'),
        icon: Layers,
        description: 'Capacidad, medidas y ejes de cada tipo.',
        roles: STAFF_ROLES,
      },
      {
        id: 'camiones',
        label: 'Camiones',
        href: admin('camiones'),
        icon: Truck,
        description: 'Flota propia, sitio base, estado y periodos fuera de servicio.',
        roles: STAFF_ROLES,
      },
      {
        id: 'costos',
        label: 'Perfiles de costo',
        href: admin('costos'),
        icon: Coins,
        description: 'Costo fijo por día, por km, por hora y extras.',
        roles: FLEET_EDITOR_ROLES,
      },
    ],
  },
  {
    label: 'Personal',
    items: [
      {
        id: 'choferes',
        label: 'Choferes',
        href: admin('choferes'),
        icon: IdCard,
        description: 'Licencias, región y vehículo habitual.',
        roles: STAFF_ROLES,
      },
      {
        id: 'ayudantes',
        label: 'Ayudantes',
        href: admin('ayudantes'),
        icon: Users,
        description: 'Personal de carga y descarga.',
        roles: STAFF_ROLES,
      },
      {
        id: 'turnos',
        label: 'Turnos',
        href: admin('turnos'),
        icon: CalendarClock,
        description: 'Horarios semanales o por fecha.',
        roles: STAFF_ROLES,
      },
    ],
  },
  {
    label: 'Productos',
    items: [
      {
        id: 'productos',
        label: 'Productos',
        href: admin('productos'),
        icon: Package,
        description: 'Peso, volumen y manejo de cada producto por empresa.',
        roles: STAFF_AND_VIEWERS,
      },
      {
        id: 'categorias',
        label: 'Categorías',
        href: admin('categorias'),
        icon: Tags,
        description: 'Familias de producto para las reglas de carga.',
        roles: STAFF_AND_VIEWERS,
      },
      {
        id: 'compatibilidad',
        label: 'Compatibilidad',
        href: admin('compatibilidad'),
        icon: Grid3x3,
        description: 'Qué categorías pueden viajar juntas.',
        roles: STAFF_ROLES,
      },
    ],
  },
  {
    label: 'Sistema',
    items: [
      {
        id: 'empresas',
        label: 'Empresas',
        href: admin('empresas'),
        icon: Building2,
        description: 'Operador y empresas del grupo.',
        roles: STAFF_AND_VIEWERS,
      },
      {
        id: 'parametros',
        label: 'Parámetros',
        href: admin('parametros'),
        icon: SlidersHorizontal,
        description: 'Valores que usa la planeación, con excepciones por región o empresa.',
        roles: STAFF_ROLES,
      },
      {
        id: 'usuarios',
        label: 'Usuarios y permisos',
        href: admin('usuarios'),
        icon: UserCog,
        description: 'Invitar, asignar roles y activar o desactivar el acceso.',
        roles: ['admin'],
      },
    ],
  },
];

export const ADMIN_ITEMS: readonly NavItem[] = ADMIN_GROUPS.flatMap((g) => g.items);

/** Anyone who can open at least one administration screen sees the panel. */
const ADMIN_PANEL_ROLES: readonly AppRole[] = [...new Set(ADMIN_ITEMS.flatMap((i) => i.roles))];

/**
 * Modules on the home page. Operational modules (requests, planning, trips, billing) join
 * here as they are built (H3 onwards).
 */
export const HOME_GROUPS: readonly NavGroup[] = [
  {
    label: 'Administración',
    items: [
      {
        id: 'administracion',
        label: ADMIN_TITLE,
        href: ADMIN_PATH,
        icon: Settings,
        description: 'Red, flota, personal, productos, empresas, parámetros y usuarios.',
        roles: ADMIN_PANEL_ROLES,
      },
    ],
  },
];

function visible(items: readonly NavItem[], roles: readonly AppRole[]): NavItem[] {
  return items.filter((i) => hasAnyRole(roles, i.roles));
}

/** Home modules visible to these roles (empty groups are dropped). */
export function homeForRoles(roles: readonly AppRole[]): NavGroup[] {
  return HOME_GROUPS.map((g) => ({ ...g, items: visible(g.items, roles) })).filter(
    (g) => g.items.length > 0,
  );
}

/** Administration screens visible to these roles, in panel order. */
export function adminItemsForRoles(roles: readonly AppRole[]): NavItem[] {
  return visible(ADMIN_ITEMS, roles);
}

/** The administration screen that contains `pathname` (longest match). */
export function navItemForPath(pathname: string): NavItem | undefined {
  return [...ADMIN_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
}

export function navItem(id: string): NavItem {
  const item = ADMIN_ITEMS.find((i) => i.id === id);
  if (!item) throw new Error(`Unknown navigation item: ${id}`);
  return item;
}

/** Area label of an administration screen ("Flota" for camiones). */
export function areaOf(id: string): string | undefined {
  return ADMIN_GROUPS.find((g) => g.items.some((i) => i.id === id))?.label;
}

export interface ModuleFrame {
  /** Module the page belongs to: the panel itself, or one of its screens («Sitios»). */
  title: string;
  /**
   * One level up, so each arrow leads to the previous step: edit form → record sheet → list →
   * panel → home page.
   */
  backHref: string;
}

/** Header of an internal module for `pathname`, or null on the home page. */
export function moduleFrameForPath(pathname: string): ModuleFrame | null {
  if (pathname !== ADMIN_PATH && !pathname.startsWith(`${ADMIN_PATH}/`)) return null;
  const segments = pathname.split('/').filter(Boolean);
  const parent = segments.length <= 1 ? HOME_PATH : `/${segments.slice(0, -1).join('/')}`;
  return { title: navItemForPath(pathname)?.label ?? ADMIN_TITLE, backHref: parent };
}
