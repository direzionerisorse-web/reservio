const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:_-]{7,119}$/;

export function normalizeUuid(value: unknown): string | null {
  const candidate = String(value ?? "").trim();
  return UUID_PATTERN.test(candidate) ? candidate.toLowerCase() : null;
}

export function normalizeUuidList(
  value: unknown,
  fallback?: unknown,
): string[] {
  const source = Array.isArray(value)
    ? value
    : value == null || value === ""
      ? fallback == null || fallback === ""
        ? []
        : [fallback]
      : [value];

  const unique = new Set<string>();
  for (const item of source) {
    const normalized = normalizeUuid(item);
    if (normalized) unique.add(normalized);
  }

  return Array.from(unique).slice(0, 24);
}

export function normalizeIdempotencyKey(value: unknown): string | null {
  const candidate = String(value ?? "").trim();
  return IDEMPOTENCY_KEY_PATTERN.test(candidate) ? candidate : null;
}
