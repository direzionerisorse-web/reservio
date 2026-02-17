// lib/director/contextKey.ts
type SignalsForKey = {
  expected_pax: number;
  tasks_total: number;
  departments_count: number;
  coverage_ratio: number; // 0..1
  checkin_ratio: number; // 0..1
  peak_window: string | null;
  peak_in_minutes: number | null;
};

function round2(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

// Canonical string: stessa situazione => stessa stringa (ordine fisso, valori normalizzati)
export function canonicalSignalsString(s: SignalsForKey) {
  const exp = Math.max(0, Math.floor(Number(s.expected_pax || 0)));
  const tasks = Math.max(0, Math.floor(Number(s.tasks_total || 0)));
  const depts = Math.max(0, Math.floor(Number(s.departments_count || 0)));
  const cov = round2(Number(s.coverage_ratio || 0));
  const chk = round2(Number(s.checkin_ratio || 0));
  const peak = (s.peak_window || "").trim() || "—";
  const peakIn =
    s.peak_in_minutes === null || s.peak_in_minutes === undefined
      ? "—"
      : String(Math.floor(s.peak_in_minutes));

  return `exp=${exp}|tasks=${tasks}|depts=${depts}|cov=${cov}|chk=${chk}|peak=${peak}|pmin=${peakIn}`;
}
// lib/director/contextKey.ts (continua)
async function sha256Hex(input: string) {
  // Web Crypto
  const enc = new TextEncoder();
  const buf = enc.encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  const arr = Array.from(new Uint8Array(digest));
  return arr.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Fallback hash breve (deterministico, non crittografico)
function hashStrShort(s: string) {
  let h = 2166136261; // FNV-like
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // base36 compatto
  return (h >>> 0).toString(36);
}

export async function computeContextKey(
  service_date: string,
  signals: SignalsForKey,
) {
  const canon = canonicalSignalsString(signals);
  const payload = `d=${service_date}|${canon}`;

  try {
    const hex = await sha256Hex(payload);
    // teniamola corta (16-20 char) ma robusta
    return `ctx_${hex.slice(0, 20)}`;
  } catch {
    return `ctx_${hashStrShort(payload)}`;
  }
}
