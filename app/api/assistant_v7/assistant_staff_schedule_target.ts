type StaffPlanningTimeframe = "today" | "tomorrow" | "week" | undefined;

function getLocalIsoDate(base: Date = new Date()) {
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addLocalDays(baseIso: string, deltaDays: number) {
  const [y, m, d] = baseIso.split("-").map((value) => Number(value));
  if (!y || !m || !d) return baseIso;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalIsoDate(dt);
}

export function buildStaffPlanningNavigateTarget(
  timeframe?: StaffPlanningTimeframe,
) {
  if (timeframe === "today") {
    return `/admin/staff/schedule?date=${encodeURIComponent(getLocalIsoDate())}`;
  }

  if (timeframe === "tomorrow") {
    return `/admin/staff/schedule?date=${encodeURIComponent(addLocalDays(getLocalIsoDate(), 1))}`;
  }

  return "/admin/staff/schedule";
}
