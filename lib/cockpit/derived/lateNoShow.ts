// lib/cockpit/derived/lateNoShow.ts

export type LateNoShowResult = {
  late: Array<any>;
  noshow: Array<any>;
  lateCount: number;
  noShowCount: number;
  latePax: number;
  noShowPax: number;
  lateIds: Set<string>;
  noShowIds: Set<string>;
};

export function computeLateAndNoShow(opts: {
  canComputeHeavy: boolean;
  autoRefresh: boolean;
  isOnline: boolean;
  documentHidden: boolean;
  clockTick: number | string;

  checkinFeedSafe: any[];
  tablesSafe: any[];

  lateGraceMin: number;
  noShowMin: number;

  // date/time helpers
  getLocalISODate: () => string;
  parseHHMMToMinutes: (hhmm: any) => number | null;
  localDateAtMinutes: (dateISO: string, minutes: number) => Date;

  // numeric helper
  asNumber: (v: unknown, fallback: number) => number;

  // reservation/table helpers
  reservationIdOf: (r: any) => string | null;
  reservationNameOf: (r: any) => string | null;
  reservationPaxOf: (r: any) => any;
  reservationTimeOf: (r: any) => string | null;

  deriveTableState: (status: any) => string;
  tableHasReservationSignal: (t: any) => boolean;
  reservationLikeFromTable: (t: any, snapshotOrNull: any) => any;

  isCancelledReservation: (r: any) => boolean;
  isCheckedInReservation: (r: any) => boolean;
}): LateNoShowResult {
  const empty: LateNoShowResult = {
    late: [],
    noshow: [],
    lateCount: 0,
    noShowCount: 0,
    latePax: 0,
    noShowPax: 0,
    lateIds: new Set<string>(),
    noShowIds: new Set<string>(),
  };

  const {
    canComputeHeavy,
    autoRefresh,
    isOnline,
    documentHidden,
    clockTick,
    checkinFeedSafe,
    tablesSafe,
    lateGraceMin,
    noShowMin,
    getLocalISODate,
    parseHHMMToMinutes,
    localDateAtMinutes,
    asNumber,
    reservationIdOf,
    reservationNameOf,
    reservationPaxOf,
    reservationTimeOf,
    deriveTableState,
    tableHasReservationSignal,
    reservationLikeFromTable,
    isCancelledReservation,
    isCheckedInReservation,
  } = opts;

  if (!canComputeHeavy) return empty;

  // perf guardrails: niente CPU burn se non serve
  if (!autoRefresh) return empty;
  if (!isOnline) return empty;
  if (documentHidden) return empty;

  const now = asNumber(clockTick, Date.now());
  const dateISO = getLocalISODate();

  const merged: any[] = [];
  const seen = new Set<string>();

  const pushUnique = (r: any, keyHint?: string) => {
    if (!r) return;
    const rid = String(reservationIdOf(r) || "");
    const key = rid || String(keyHint || "");
    if (!key) return;
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(r);
  };

  const baseFeed = Array.isArray(checkinFeedSafe) ? checkinFeedSafe : [];
  for (const r of baseFeed) {
    const timeStr = reservationTimeOf(r) || "";
    const name = reservationNameOf(r) || "";
    const tableKey = String((r as any)?.table_id || (r as any)?.tableId || "");
    pushUnique(r, `${tableKey}|${timeStr}|${name}`);
  }

  const baseTables = Array.isArray(tablesSafe) ? tablesSafe : [];
  for (const t of baseTables) {
    if (!t) continue;
    const base = deriveTableState((t as any)?.status);
    if (base === "OCCUPIED" || base === "BLOCKED") continue;
    if (!tableHasReservationSignal(t)) continue;

    const r = reservationLikeFromTable(t, null);
    if (!r) continue;

    const timeStr = reservationTimeOf(r) || "";
    const name = reservationNameOf(r) || "";
    const tableKey = String((t as any)?.id || (t as any)?.table_id || "");
    pushUnique(r, `${tableKey}|${timeStr}|${name}`);
  }

  if (merged.length === 0) return empty;

  const late: Array<any> = [];
  const noshow: Array<any> = [];

  for (const r of merged) {
    if (!r) continue;
    if (isCancelledReservation(r)) continue;
    if (isCheckedInReservation(r)) continue;

    const timeStr = reservationTimeOf(r);
    const mm = parseHHMMToMinutes(timeStr);
    if (mm == null) continue;

    const sched = localDateAtMinutes(dateISO, mm).getTime();
    const diffMin = Math.floor((now - sched) / 60000);
    if (diffMin < lateGraceMin) continue;

    const rid = reservationIdOf(r);
    const name = reservationNameOf(r);
    const pax = reservationPaxOf(r);

    const payload = {
      reservationId: rid,
      name,
      pax,
      time: timeStr,
      diffMin,
      raw: r,
    };

    if (diffMin >= noShowMin) noshow.push(payload);
    else late.push(payload);
  }

  if (late.length === 0 && noshow.length === 0) return empty;

  late.sort((a, b) => b.diffMin - a.diffMin);
  noshow.sort((a, b) => b.diffMin - a.diffMin);

  const latePax = late.reduce((s, x) => s + asNumber(x.pax, 0), 0);
  const noShowPax = noshow.reduce((s, x) => s + asNumber(x.pax, 0), 0);

  return {
    late,
    noshow,
    lateCount: late.length,
    noShowCount: noshow.length,
    latePax,
    noShowPax,
    lateIds: new Set(late.map((x) => x.reservationId).filter(Boolean)),
    noShowIds: new Set(noshow.map((x) => x.reservationId).filter(Boolean)),
  };
}
