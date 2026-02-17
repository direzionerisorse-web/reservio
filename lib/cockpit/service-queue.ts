// lib/cockpit/service-queue.ts

export const SERVICE_QUEUE_THRESHOLDS = {
  warn: 12,
  danger: 20,
  critical: 28,
} as const;

export type ServiceQueueThresholds = typeof SERVICE_QUEUE_THRESHOLDS;

export type ServiceQueueItemNormalized = {
  key: string;
  minutes: number;
  // campi grezzi pass-through
  id?: unknown;
  table_id?: unknown;
  tableId?: unknown;
  reservation_id?: unknown;
  reservationId?: unknown;
  created_at?: unknown;
  createdAt?: unknown;
  startedAt?: unknown;
  title?: unknown;
  label?: unknown;
  table_label?: unknown;
  table_number?: unknown;
  [k: string]: unknown;
};

export function isServiceQueueCritical(
  minutes: number,
  thresholds: ServiceQueueThresholds = SERVICE_QUEUE_THRESHOLDS
): boolean {
  return minutes >= thresholds.critical;
}

function safeKey(it: any, clockTick: number): string {
  return String(
    it?.id ||
      it?.table_id ||
      it?.tableId ||
      it?.reservation_id ||
      it?.reservationId ||
      it?.created_at ||
      it?.createdAt ||
      clockTick
  );
}

export function mapAndSortServiceQueue(args: {
  snapshot: unknown;
  clockTick: number;
  enabled: boolean;
  minutesSince: (ts: unknown) => number;
  limit?: number;
}): ServiceQueueItemNormalized[] {
  const { snapshot, clockTick, enabled, minutesSince, limit = 10 } = args;

  if (!enabled) return [];

  const snap: any = snapshot as any;

  const q =
    snap?.serviceQueue ||
    snap?.service_queue ||
    snap?.queue ||
    snap?.serviceQueueItems ||
    [];

  const arr: any[] = Array.isArray(q) ? q : [];

  const mapped: ServiceQueueItemNormalized[] = arr
    .map((it: any) => {
      const mins =
        typeof it?.minutes === "number"
          ? it.minutes
          : minutesSince(it?.startedAt || it?.createdAt || it?.created_at || null);

      return {
        ...(it || {}),
        minutes: mins,
        key: safeKey(it, clockTick),
      };
    })
    .filter((x) => Number.isFinite(x.minutes));

  mapped.sort((a, b) => b.minutes - a.minutes);
  return mapped.slice(0, limit);
}
