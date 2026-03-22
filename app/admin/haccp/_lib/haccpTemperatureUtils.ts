export type HaccpAssetTemperatureBounds = {
  min_temp_c: number | null;
  max_temp_c: number | null;
};

export type HaccpTemperatureLogLike = {
  asset_id: string;
  measured_at: string;
  temperature_c: number;
};

export function getRomeISODate() {
  try {
    const s = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Rome",
    });
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  } catch {}

  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function isValidISODate(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function addDaysISO(dateISO: string, days: number) {
  const [year, month, day] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function toNumberOrNull(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function measuredAtForSelectedDate(dateISO: string) {
  const [year, month, day] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1, 12, 0, 0)).toISOString();
}

export function latestLogsByAsset<T extends HaccpTemperatureLogLike>(logs: T[]) {
  const map: Record<string, T> = {};
  for (const row of logs) {
    const current = map[row.asset_id];
    if (!current || row.measured_at > current.measured_at) {
      map[row.asset_id] = row;
    }
  }
  return map;
}

export function isAssetTemperatureOutOfRange(
  asset: HaccpAssetTemperatureBounds,
  latest: HaccpTemperatureLogLike | undefined,
) {
  if (!latest) return false;
  if (typeof asset.min_temp_c === "number" && latest.temperature_c < asset.min_temp_c) {
    return true;
  }
  if (typeof asset.max_temp_c === "number" && latest.temperature_c > asset.max_temp_c) {
    return true;
  }
  return false;
}