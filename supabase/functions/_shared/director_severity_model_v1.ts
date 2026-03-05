// supabase/functions/_shared/director_severity_model_v1.ts
// Director Severity Model v1 (runtime-only)
// Enterprise rule: one model to rank cards consistently.
//
// rank_score: 0..100
// Inputs:
// - priorityScore: 0..100 (existing field)
// - severity: info|warn|critical
// - impact: 0..1 (optional; best-effort)
// - confidence: 0..1 (optional; best-effort)

export type CardSeverity = "info" | "warn" | "critical";

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function clampInt(n: number, min: number, max: number, fallback = min) {
  if (!Number.isFinite(n)) return fallback;
  const x = Math.trunc(n);
  return Math.max(min, Math.min(max, x));
}

function asNumber(x: unknown): number | null {
  const n = typeof x === "number" ? x : Number(x);
  return Number.isFinite(n) ? n : null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function normalizeImpact(raw: unknown): number {
  // Accept: 0..1, or 0..100, or string percentage "35%"
  if (raw == null) return 0.5;

  if (typeof raw === "string") {
    const s = raw.trim();
    const pct = s.endsWith("%") ? Number(s.slice(0, -1)) : Number(s);
    if (Number.isFinite(pct)) {
      return pct > 1 ? clamp01(pct / 100) : clamp01(pct);
    }
    return 0.5;
  }

  const n = asNumber(raw);
  if (n === null) return 0.5;
  return n > 1 ? clamp01(n / 100) : clamp01(n);
}

export function normalizeConfidence(raw: unknown): number {
  // Accept: 0..1 or 0..100
  if (raw == null) return 0.6;
  const n = asNumber(raw);
  if (n === null) return 0.6;
  return n > 1 ? clamp01(n / 100) : clamp01(n);
}

export function severityWeight(sev: CardSeverity): number {
  // Used only to slightly boost critical over warn over info
  if (sev === "critical") return 1.15;
  if (sev === "warn") return 1.0;
  return 0.85;
}

export function computeRankScore(params: {
  priorityScore: number | null | undefined; // 0..100 (expected)
  severity: CardSeverity | null | undefined;
  impact?: unknown; // 0..1 or 0..100
  confidence?: unknown; // 0..1 or 0..100
}): number {
  const ps = clampInt(Number(params.priorityScore ?? 0), 0, 100, 0);
  const sev = (params.severity ?? "info") as CardSeverity;

  const impact = normalizeImpact(params.impact);
  const conf = normalizeConfidence(params.confidence);

  // Simple, stable, explainable formula:
  // base = priorityScore
  // multiplied by:
  // - severity weight (small effect, avoids weird inversions)
  // - impact factor (0.80..1.20)
  // - confidence factor (0.85..1.15)
  const impactFactor = 0.8 + 0.4 * impact; // 0.8..1.2
  const confFactor = 0.85 + 0.3 * conf; // 0.85..1.15

  const raw = ps * severityWeight(sev) * impactFactor * confFactor;
  return clampInt(raw, 0, 100, ps);
}

// Best-effort extraction from a Director Card row (unknown shape)
export function extractImpactConfidenceFromCard(card: unknown): {
  impact: number;
  confidence: number;
} {
  // Try payload_json first (common place for extra runtime fields)
  if (!isRecord(card)) {
    return { impact: normalizeImpact(null), confidence: normalizeConfidence(null) };
  }

  const payload = (card["payload_json"] ?? card["payload"] ?? null) as unknown;
  const p = isRecord(payload) ? payload : null;

  const impactRaw =
    (p ? (p["impact"] ?? p["impact_score"] ?? p["expected_occupancy_impact"]) : null) ??
    card["expected_occupancy_impact"] ??
    null;

  const confRaw =
    (p ? (p["confidence"] ?? p["confidence_score"]) : null) ??
    card["confidence"] ??
    null;

  return {
    impact: normalizeImpact(impactRaw),
    confidence: normalizeConfidence(confRaw),
  };
}