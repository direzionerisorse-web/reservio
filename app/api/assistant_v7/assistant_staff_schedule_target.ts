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
  options?: {
    date?: string | null;
    noraFocus?: "review" | null;
    noraDeptId?: string | null;
  },
) {
  const focusDate = String(options?.date || "").trim();
  const isIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(focusDate);
  const noraFocus = options?.noraFocus === "review" ? "review" : null;
  const noraDeptId = String(options?.noraDeptId || "").trim();

  if (noraFocus && isIsoDate) {
    const qs = new URLSearchParams();
    qs.set("noraFocus", "review");
    if (noraDeptId) qs.set("noraDeptId", noraDeptId);
    return `/admin/staff/day/${encodeURIComponent(focusDate)}?${qs.toString()}`;
  }

  if (timeframe === "today") {
    return `/admin/staff/schedule?date=${encodeURIComponent(getLocalIsoDate())}`;
  }

  if (timeframe === "tomorrow") {
    return `/admin/staff/schedule?date=${encodeURIComponent(addLocalDays(getLocalIsoDate(), 1))}`;
  }

  return "/admin/staff/schedule";
}
