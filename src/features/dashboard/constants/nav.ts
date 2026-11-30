export const DASHBOARD_NAV_ITEMS = [
  { path: "/dashboard", label: "Inicio", icon: "Home" },
  { path: "/dashboard/formularios", label: "Formularios", icon: "FileText" },
  {
    path: "/dashboard/lecturas",
    label: "Lecturas",
    icon: "Gauge",
    roles: ["ADMIN", "CORDINADOR", "SUPERVISOR"],
  },
  {
    path: "/dashboard/flujos",
    label: "Flujos",
    icon: "ClipboardList",
    roles: ["ADMIN", "EXTERNO"],
  },
  {
    path: "/dashboard/motorcycles",
    label: "Motocicletas",
    icon: "Bike",
    roles: ["ADMIN"],
  },
  {
    path: "/dashboard/catalogos",
    label: "Catálogos",
    icon: "BookOpen",
    roles: ["ADMIN"],
  },
  {
    path: "/dashboard/contabilidad/horas-extra",
    label: "Tiempo suplementario",
    icon: "Clock",
    roles: ["CONTABILIDAD", "ADMIN", "SUPERVISOR", "CORDINADOR", "ANALISTA"],
  },
  {
    path: "/dashboard/tiempo-suplementario",
    label: "Tiempo suplementario",
    icon: "Clock",
    roles: ["TECNICO"],
  },
  {
    path: "/dashboard/talento-humano",
    label: "Talento humano",
    icon: "IdCard",
    roles: ["TALENTO_HUMANO", "ADMIN", "CORDINADOR"],
  },
  {
    path: "/dashboard/exclusiones-distribucion",
    label: "Exclusiones Distribución",
    icon: "Zap",
    roles: ["ADMIN", "CORDINADOR"],
  },
  {
    path: "/dashboard/tmr-distribucion",
    label: "TMR Distribución",
    icon: "Timer",
    roles: ["ADMIN"],
  },
  {
    path: "/dashboard/users",
    label: "Usuarios",
    icon: "Users",
    roles: ["ADMIN"],
  },
] as const;

export type DashboardNavItem = (typeof DASHBOARD_NAV_ITEMS)[number];

export function getNavItemsForRole(role: string | undefined, workProcess?: string | null) {
  if (role === "EXTERNO") {
    return DASHBOARD_NAV_ITEMS.filter((item) => item.path === "/dashboard/flujos");
  }
  if (!role) return [...DASHBOARD_NAV_ITEMS];
  return DASHBOARD_NAV_ITEMS.filter((item) => {
    if ("roles" in item && item.roles && !item.roles.includes(role as never)) return false;
    if (item.path === "/dashboard/lecturas") return canAccessLecturas(role, workProcess);
    return true;
  });
}

export function canReviewOvertime(role: string | undefined) {
  return role === "CONTABILIDAD" || role === "ADMIN";
}

/** Cambiar un aprobado de estado: solo Admin y Contabilidad. */
export function canChangeApprovedOvertimeStatus(role: string | undefined) {
  const normalized = role?.trim().toUpperCase();
  return normalized === "ADMIN" || normalized === "CONTABILIDAD";
}

/** Contabilidad/Admin pueden anular cualquier PENDING; digitadores solo los suyos (servidor). */
export function canVoidAnyOvertime(role: string | undefined) {
  return role === "CONTABILIDAD" || role === "ADMIN";
}

export function canManageOvertimeParams(role: string | undefined) {
  return role === "CONTABILIDAD" || role === "ADMIN";
}

/**
 * Vistas de revisión/gestión contable en la cinta de horas extra.
 * Digitadores usan Digitar, Cargar y Mis registros.
 * El analista solo ve los registros de su grupo.
 */
export function canSeeOvertimeReviewNav(role: string | undefined) {
  return role !== "SUPERVISOR" && role !== "CORDINADOR" && role !== "ANALISTA";
}

export function isOvertimeAnalyst(role: string | undefined) {
  return role === "ANALISTA";
}

/**
 * Quienes digitan (SUPERVISOR, CORDINADOR) no deben ver sueldos ni montos
 * calculados en horas extra; solo CONTABILIDAD y ADMIN gestionan esa parte.
 */
export function canSeeOvertimeMoney(role: string | undefined) {
  return role === "CONTABILIDAD" || role === "ADMIN";
}

/** Módulo Lecturas. El administrador siempre entra; supervisor y coordinador solo con este proceso. */
export const PROCESO_LECTURA_REPARTO = "Lectura y Reparto";

export function canAccessLecturas(role: string | undefined, workProcess?: string | null) {
  if (role === "ADMIN") return true;
  if (role !== "CORDINADOR" && role !== "SUPERVISOR") return false;
  return (workProcess?.trim() ?? "") === PROCESO_LECTURA_REPARTO;
}

/** Atención de abejas (Flujos): admin y externo, en web y en la app. */
export function canAccessAtencionAbejas(role: string | undefined) {
  return role === "ADMIN" || role === "EXTERNO";
}
