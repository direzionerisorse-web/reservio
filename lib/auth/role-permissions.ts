export type SupportedDbRole = "owner" | "admin" | "manager" | "staff";

export type KnownOperationalRole =
  | SupportedDbRole
  | "director"
  | "waiter"
  | "customer";

export type AppRole = "admin" | "manager" | "staff" | "customer";

export type RoleLabelContext = "admin" | "public" | "short";

export type PermissionKey =
  | "admin.dashboard.view"
  | "admin.settings.view"
  | "admin.settings.edit"
  | "admin.areas.view"
  | "admin.areas.edit"
  | "admin.team.view"
  | "admin.team.edit"
  | "admin.director.view"
  | "admin.calendar.view"
  | "admin.reservations.today.view"
  | "admin.reservations.archive.view"
  | "admin.reservations.create"
  | "admin.reservations.edit"
  | "admin.reservations.cancel"
  | "admin.checkin.view"
  | "admin.checkin.edit"
  | "admin.tables.view"
  | "admin.tables.edit"
  | "admin.cockpit.view"
  | "admin.events.view"
  | "admin.events.edit"
  | "admin.events.confirm"
  | "admin.menu.view"
  | "admin.menu.edit"
  | "admin.reorders.view"
  | "admin.reorders.edit"
  | "admin.customers.view"
  | "admin.customers.edit"
  | "admin.staff.view"
  | "admin.staff.edit"
  | "admin.staff.schedule.view"
  | "admin.staff.schedule.edit"
  | "admin.analytics.view"
  | "admin.ai_analytics.view"
  | "admin.docs.view"
  | "admin.service.start"
  | "admin.service.end"
  | "admin.haccp.view"
  | "admin.haccp.edit"
  | "admin.ops_audio.view"
  | "admin.phone_register.view"
  | "admin.phone_register.edit"
  | "nora.full"
  | "nora.operational"
  | "nora.limited"
  | "nora.mobile";

export type AdminRouteKey =
  | "/admin"
  | "/admin/admin-dashboard"
  | "/admin/settings"
  | "/admin/areas"
  | "/admin/director"
  | "/admin/calendar"
  | "/admin/prenotazioni"
  | "/admin/reservations"
  | "/admin/reservations/manage"
  | "/admin/checkin"
  | "/admin/tables/advanced-page"
  | "/admin/cockpit-live"
  | "/admin/events"
  | "/admin/menu"
  | "/admin/reorders"
  | "/admin/customers"
  | "/admin/staff"
  | "/admin/staff/hub"
  | "/admin/staff/schedule"
  | "/admin/analytics"
  | "/admin/ai-analytics"
  | "/admin/docs"
  | "/admin/service/start"
  | "/admin/service/end"
  | "/admin/haccp"
  | "/admin/ops-audio"
  | "/admin/mobile"
  | "/admin/mobile/nora";

export type PermissionDecision = {
  allowed: boolean;
  role: SupportedDbRole;
  reason?: string;
};

export const SUPPORTED_DB_ROLES: readonly SupportedDbRole[] = [
  "owner",
  "admin",
  "manager",
  "staff",
] as const;

export const OPERATIONAL_ROLE_ALIASES: Record<string, SupportedDbRole> = {
  owner: "owner",
  proprietario: "owner",
  titolare: "owner",

  admin: "admin",
  amministratore: "admin",

  manager: "manager",
  director: "manager",
  direttore: "manager",
  responsabile: "manager",

  staff: "staff",
  waiter: "staff",
  cameriere: "staff",
  sala: "staff",
  operatore: "staff",
};

export const ROLE_LABELS: Record<
  SupportedDbRole,
  Record<RoleLabelContext, string>
> = {
  owner: {
    admin: "Proprietario",
    public: "Titolare",
    short: "Owner",
  },
  admin: {
    admin: "Admin",
    public: "Amministratore",
    short: "Admin",
  },
  manager: {
    admin: "Manager / Direttore",
    public: "Responsabile",
    short: "Manager",
  },
  staff: {
    admin: "Staff",
    public: "Personale",
    short: "Staff",
  },
};

export const ROLE_ORDER: Record<SupportedDbRole, number> = {
  owner: 400,
  admin: 300,
  manager: 200,
  staff: 100,
};

const OWNER_PERMISSIONS: readonly PermissionKey[] = [
  "admin.dashboard.view",
  "admin.settings.view",
  "admin.settings.edit",
  "admin.areas.view",
  "admin.areas.edit",
  "admin.team.view",
  "admin.team.edit",
  "admin.director.view",
  "admin.calendar.view",
  "admin.reservations.today.view",
  "admin.reservations.archive.view",
  "admin.reservations.create",
  "admin.reservations.edit",
  "admin.reservations.cancel",
  "admin.checkin.view",
  "admin.checkin.edit",
  "admin.tables.view",
  "admin.tables.edit",
  "admin.cockpit.view",
  "admin.events.view",
  "admin.events.edit",
  "admin.events.confirm",
  "admin.menu.view",
  "admin.menu.edit",
  "admin.reorders.view",
  "admin.reorders.edit",
  "admin.customers.view",
  "admin.customers.edit",
  "admin.staff.view",
  "admin.staff.edit",
  "admin.staff.schedule.view",
  "admin.staff.schedule.edit",
  "admin.analytics.view",
  "admin.ai_analytics.view",
  "admin.docs.view",
  "admin.service.start",
  "admin.service.end",
  "admin.haccp.view",
  "admin.haccp.edit",
  "admin.ops_audio.view",
  "admin.phone_register.view",
  "admin.phone_register.edit",
  "nora.full",
  "nora.operational",
  "nora.limited",
  "nora.mobile",
];

const ADMIN_PERMISSIONS: readonly PermissionKey[] = OWNER_PERMISSIONS;

const MANAGER_PERMISSIONS: readonly PermissionKey[] = [
  "admin.dashboard.view",
  "admin.director.view",
  "admin.calendar.view",
  "admin.reservations.today.view",
  "admin.reservations.archive.view",
  "admin.reservations.create",
  "admin.reservations.edit",
  "admin.reservations.cancel",
  "admin.checkin.view",
  "admin.checkin.edit",
  "admin.tables.view",
  "admin.tables.edit",
  "admin.cockpit.view",
  "admin.events.view",
  "admin.events.edit",
  "admin.events.confirm",
  "admin.menu.view",
  "admin.reorders.view",
  "admin.reorders.edit",
  "admin.customers.view",
  "admin.customers.edit",
  "admin.staff.view",
  "admin.staff.schedule.view",
  "admin.docs.view",
  "admin.service.start",
  "admin.service.end",
  "admin.haccp.view",
  "admin.haccp.edit",
  "admin.phone_register.view",
  "admin.phone_register.edit",
  "nora.operational",
  "nora.limited",
  "nora.mobile",
];

const STAFF_PERMISSIONS: readonly PermissionKey[] = [
  "admin.reservations.today.view",
  "admin.checkin.view",
  "admin.checkin.edit",
  "admin.tables.view",
  "admin.cockpit.view",
  "admin.events.view",
  "admin.customers.view",
  "admin.docs.view",
  "admin.service.start",
  "admin.service.end",
  "admin.haccp.view",
  "admin.haccp.edit",
  "admin.phone_register.view",
  "nora.limited",
  "nora.mobile",
];

export const ROLE_PERMISSIONS: Record<
  SupportedDbRole,
  readonly PermissionKey[]
> = {
  owner: OWNER_PERMISSIONS,
  admin: ADMIN_PERMISSIONS,
  manager: MANAGER_PERMISSIONS,
  staff: STAFF_PERMISSIONS,
};

export const ROUTE_REQUIRED_PERMISSIONS: Partial<
  Record<AdminRouteKey, PermissionKey>
> = {
  "/admin": "admin.dashboard.view",
  "/admin/admin-dashboard": "admin.dashboard.view",
  "/admin/settings": "admin.settings.view",
  "/admin/areas": "admin.areas.view",
  "/admin/director": "admin.director.view",
  "/admin/calendar": "admin.calendar.view",
  "/admin/prenotazioni": "admin.reservations.today.view",
  "/admin/reservations": "admin.reservations.archive.view",
  "/admin/reservations/manage": "admin.reservations.create",
  "/admin/checkin": "admin.checkin.view",
  "/admin/tables/advanced-page": "admin.tables.view",
  "/admin/cockpit-live": "admin.cockpit.view",
  "/admin/events": "admin.events.view",
  "/admin/menu": "admin.menu.view",
  "/admin/reorders": "admin.reorders.view",
  "/admin/customers": "admin.customers.view",
  "/admin/staff": "admin.staff.view",
  "/admin/staff/hub": "admin.staff.view",
  "/admin/staff/schedule": "admin.staff.schedule.view",
  "/admin/analytics": "admin.analytics.view",
  "/admin/ai-analytics": "admin.ai_analytics.view",
  "/admin/docs": "admin.docs.view",
  "/admin/service/start": "admin.service.start",
  "/admin/service/end": "admin.service.end",
  "/admin/haccp": "admin.haccp.view",
  "/admin/ops-audio": "admin.ops_audio.view",
  "/admin/mobile": "nora.mobile",
  "/admin/mobile/nora": "nora.mobile",
};

export function normalizeRole(value: unknown): SupportedDbRole {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!raw) return "staff";

  return OPERATIONAL_ROLE_ALIASES[raw] ?? "staff";
}

export function isSupportedDbRole(value: unknown): value is SupportedDbRole {
  return SUPPORTED_DB_ROLES.includes(value as SupportedDbRole);
}

export function roleLabel(
  value: unknown,
  context: RoleLabelContext = "admin",
): string {
  const role = normalizeRole(value);
  return ROLE_LABELS[role][context];
}

export function roleRank(value: unknown): number {
  return ROLE_ORDER[normalizeRole(value)] ?? 0;
}

export function hasAtLeastRole(
  actualRole: unknown,
  minimumRole: SupportedDbRole,
): boolean {
  return roleRank(actualRole) >= ROLE_ORDER[minimumRole];
}

export function hasPermission(
  roleValue: unknown,
  permission: PermissionKey,
): boolean {
  const role = normalizeRole(roleValue);
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canAccessRoute(
  roleValue: unknown,
  route: AdminRouteKey,
): PermissionDecision {
  const role = normalizeRole(roleValue);
  const requiredPermission = ROUTE_REQUIRED_PERMISSIONS[route];

  if (!requiredPermission) {
    return {
      allowed: false,
      role,
      reason: "Route non governata dalla mappa permessi.",
    };
  }

  if (!hasPermission(role, requiredPermission)) {
    return {
      allowed: false,
      role,
      reason: "Ruolo insufficiente per questa sezione.",
    };
  }

  return {
    allowed: true,
    role,
  };
}

export function canManageTeam(roleValue: unknown): boolean {
  const role = normalizeRole(roleValue);
  return role === "owner" || role === "admin";
}

export function canManageSettings(roleValue: unknown): boolean {
  return hasPermission(roleValue, "admin.settings.edit");
}

export function canUseOperationalNora(roleValue: unknown): boolean {
  return (
    hasPermission(roleValue, "nora.full") ||
    hasPermission(roleValue, "nora.operational") ||
    hasPermission(roleValue, "nora.limited")
  );
}

export function mapRoleToAppRole(roleValue: unknown): AppRole {
  const role = normalizeRole(roleValue);

  if (role === "owner") return "admin";
  if (role === "admin") return "admin";
  if (role === "manager") return "manager";
  if (role === "staff") return "staff";

  return "customer";
}

export function isElevatedRole(roleValue: unknown): boolean {
  const role = normalizeRole(roleValue);
  return role === "owner" || role === "admin" || role === "manager";
}

export function isServiceRole(roleValue: unknown): boolean {
  const role = normalizeRole(roleValue);
  return role === "manager" || role === "staff";
}

export function listRolePermissions(
  roleValue: unknown,
): readonly PermissionKey[] {
  const role = normalizeRole(roleValue);
  return ROLE_PERMISSIONS[role];
}
