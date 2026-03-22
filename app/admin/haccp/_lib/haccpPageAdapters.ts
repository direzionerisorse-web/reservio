import type {
  HaccpDispatchScope,
  OpsDepartmentRow,
  StaffPersonRow,
} from "../_components/HaccpDispatchCard";

export type HaccpDeliveryRow = {
  id: string;
  restaurant_id: string;
  department_id: string;
  staff_id: string | null;
  phone: string | null;
  status: string;
  opened_at: string | null;
  sent_at: string | null;
  submitted_at: string | null;
  dispatch_token_expires_at: string | null;
  meta: Record<string, unknown>;
  created_at: string | null;
  updated_at: string | null;
};

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function asTrimmedString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function normalizeDispatchScopeLabel(scope: HaccpDispatchScope) {
  switch (scope) {
    case "opening_checklist":
      return "Checklist apertura";
    case "closing_checklist":
      return "Checklist chiusura";
    case "temperature_check":
      return "Controllo temperature";
    case "generic":
    default:
      return "Controllo HACCP";
  }
}

export function getDispatchServiceDate(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  return asTrimmedString(dispatch?.service_date);
}

export function normalizeDepartmentRows(value: unknown): OpsDepartmentRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (row): row is OpsDepartmentRow =>
        !!row &&
        typeof row === "object" &&
        typeof (row as OpsDepartmentRow).id === "string" &&
        typeof (row as OpsDepartmentRow).restaurant_id === "string" &&
        typeof (row as OpsDepartmentRow).name === "string",
    )
    .map((row) => ({
      id: row.id,
      restaurant_id: row.restaurant_id,
      name: row.name.trim(),
      is_active: !!row.is_active,
    }))
    .filter((row) => row.name);
}

export function normalizeStaffPeople(value: unknown): StaffPersonRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (row): row is StaffPersonRow =>
        !!row &&
        typeof row === "object" &&
        typeof (row as StaffPersonRow).id === "string" &&
        typeof (row as StaffPersonRow).restaurant_id === "string",
    )
    .map((row) => ({
      id: row.id,
      restaurant_id: row.restaurant_id,
      department_id: typeof row.department_id === "string" ? row.department_id : null,
      full_name: typeof row.full_name === "string" ? row.full_name : null,
      phone: typeof row.phone === "string" ? row.phone : null,
    }));
}

export function normalizeDeliveryRows(value: unknown, selectedDate: string): HaccpDeliveryRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (row): row is Record<string, unknown> =>
        !!row &&
        typeof row === "object" &&
        typeof (row as { id?: unknown }).id === "string" &&
        typeof (row as { restaurant_id?: unknown }).restaurant_id === "string" &&
        typeof (row as { department_id?: unknown }).department_id === "string" &&
        typeof (row as { status?: unknown }).status === "string",
    )
    .map((row) => ({
      id: row.id as string,
      restaurant_id: row.restaurant_id as string,
      department_id: row.department_id as string,
      staff_id: typeof row.staff_id === "string" ? row.staff_id : null,
      phone: typeof row.phone === "string" ? row.phone : null,
      status: row.status as string,
      opened_at: typeof row.opened_at === "string" ? row.opened_at : null,
      sent_at: typeof row.sent_at === "string" ? row.sent_at : null,
      submitted_at: typeof row.submitted_at === "string" ? row.submitted_at : null,
      dispatch_token_expires_at:
        typeof row.dispatch_token_expires_at === "string" ? row.dispatch_token_expires_at : null,
      meta: isPlainObject(row.meta) ? row.meta : {},
      created_at: typeof row.created_at === "string" ? row.created_at : null,
      updated_at: typeof row.updated_at === "string" ? row.updated_at : null,
    }))
    .filter((row) => getDispatchServiceDate(row.meta) === selectedDate);
}