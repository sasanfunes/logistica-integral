import {
  Building2,
  CalendarClock,
  Coins,
  Grid3x3,
  IdCard,
  LayoutGrid,
  Layers,
  MapPin,
  Package,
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

const EVERYONE: readonly AppRole[] = [
  'admin',
  'logistics_manager',
  'planner',
  'driver',
  'helper',
  'company_viewer',
];
const STAFF_AND_VIEWERS: readonly AppRole[] = [...STAFF_ROLES, 'company_viewer'];

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: 'General',
    items: [
      {
        id: 'inicio',
        label: 'Inicio',
        href: '/inicio',
        icon: LayoutGrid,
        description: 'Módulos disponibles para tu rol.',
        roles: EVERYONE,
      },
    ],
  },
  {
    label: 'Red y flota',
    items: [
      {
        id: 'sitios',
        label: 'Sitios',
        href: '/catalogos/sitios',
        icon: MapPin,
        description: 'Fábricas, sucursales, CEDIS y patios donde se carga.',
        roles: STAFF_AND_VIEWERS,
      },
      {
        id: 'tipos-de-camion',
        label: 'Tipos de camión',
        href: '/catalogos/tipos-de-camion',
        icon: Layers,
        description: 'Capacidad, medidas y ejes de cada tipo.',
        roles: STAFF_ROLES,
      },
      {
        id: 'camiones',
        label: 'Camiones',
        href: '/catalogos/camiones',
        icon: Truck,
        description: 'Flota propia, sitio base, estado y periodos fuera de servicio.',
        roles: STAFF_ROLES,
      },
      {
        id: 'costos',
        label: 'Perfiles de costo',
        href: '/catalogos/costos',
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
        href: '/catalogos/choferes',
        icon: IdCard,
        description: 'Licencias, región y vehículo habitual.',
        roles: STAFF_ROLES,
      },
      {
        id: 'ayudantes',
        label: 'Ayudantes',
        href: '/catalogos/ayudantes',
        icon: Users,
        description: 'Personal de carga y descarga.',
        roles: STAFF_ROLES,
      },
      {
        id: 'turnos',
        label: 'Turnos',
        href: '/catalogos/turnos',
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
        href: '/catalogos/productos',
        icon: Package,
        description: 'Peso, volumen y manejo de cada producto por empresa.',
        roles: STAFF_AND_VIEWERS,
      },
      {
        id: 'categorias',
        label: 'Categorías',
        href: '/catalogos/categorias',
        icon: Tags,
        description: 'Familias de producto para las reglas de carga.',
        roles: STAFF_AND_VIEWERS,
      },
      {
        id: 'compatibilidad',
        label: 'Compatibilidad',
        href: '/catalogos/compatibilidad',
        icon: Grid3x3,
        description: 'Qué categorías pueden viajar juntas.',
        roles: STAFF_ROLES,
      },
    ],
  },
  {
    label: 'Administración',
    items: [
      {
        id: 'empresas',
        label: 'Empresas',
        href: '/configuracion/empresas',
        icon: Building2,
        description: 'Operador y empresas del grupo.',
        roles: STAFF_AND_VIEWERS,
      },
      {
        id: 'parametros',
        label: 'Parámetros',
        href: '/configuracion/parametros',
        icon: SlidersHorizontal,
        description: 'Valores que usa la planeación, con excepciones.',
        roles: STAFF_ROLES,
      },
      {
        id: 'usuarios',
        label: 'Usuarios',
        href: '/configuracion/usuarios',
        icon: UserCog,
        description: 'Accesos, roles y estado de cada persona.',
        roles: ['admin'],
      },
    ],
  },
];

export const NAV_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Navigation visible to a user with these roles (empty groups are dropped). */
export function navForRoles(roles: readonly AppRole[]): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => hasAnyRole(roles, i.roles)),
  })).filter((g) => g.items.length > 0);
}

/** The entry whose page contains `pathname` (longest match). */
export function navItemForPath(pathname: string): NavItem | undefined {
  return [...NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
}

export function navItem(id: string): NavItem {
  const item = NAV_ITEMS.find((i) => i.id === id);
  if (!item) throw new Error(`Unknown navigation item: ${id}`);
  return item;
}
