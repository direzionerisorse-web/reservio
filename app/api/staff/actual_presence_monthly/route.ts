import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type StaffMonthBucket = {
  planned: Set<string>;
  present: Set<string>;
  absent: Set<string>;
  plannedMinutesByDate: Map<string, number>;
};

function safeText(input: unknown, max = 160) {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function getMonthRange(month: string) {
  const match = month.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const monthNum = Number(match[2]);
  if (!year || !monthNum || monthNum < 1 || monthNum > 12) return null;

  const start = `${match[1]}-${match[2]}-01`;
  const next = new Date(year, monthNum, 1);
  next.setDate(0);
  const end = `${match[1]}-${match[2]}-${String(next.getDate()).padStart(2, "0")}`;
  return { start, end };
}

function makeSupabase() {
  const url = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !key) throw new Error("CONFIG");

  return createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-actual-presence-monthly" } },
  });
}

function minutesBetween(start: string, end: string) {
  const toHHMM = (value: string) => {
    const text = safeText(value, 16);
    if (/^\d{2}:\d{2}:\d{2}$/.test(text)) return text.slice(0, 5);
    if (/^\d{2}:\d{2}$/.test(text)) return text;
    const match = text.match(/^(\d{2}:\d{2})/);
    return match?.[1] ?? "00:00";
  };
  const toMinutes = (value: string) => {
    const match = toHHMM(value).match(/^(\d{2}):(\d{2})$/);
    if (!match) return 0;
    return Number(match[1]) * 60 + Number(match[2]);
  };
  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);
  if (endMinutes === startMinutes) return 0;
  if (endMinutes > startMinutes) return endMinutes - startMinutes;
  return 24 * 60 - startMinutes + endMinutes;
}

function eachDate(from: string, to: string) {
  const out: string[] = [];
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return out;
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, "0");
    const day = String(cursor.getDate()).padStart(2, "0");
    out.push(`${year}-${month}-${day}`);
  }
  return out;
}

function overlapMonthDays(dateFrom: string, dateTo: string, monthStart: string, monthEnd: string) {
  const from = dateFrom < monthStart ? monthStart : dateFrom;
  const to = dateTo > monthEnd ? monthEnd : dateTo;
  if (from > to) return [];
  return eachDate(from, to);
}

function sortedDates(values: Set<string>) {
  return Array.from(values).sort((a, b) => a.localeCompare(b));
}

function ensureBucket(map: Map<string, StaffMonthBucket>, staffId: string) {
  const existing = map.get(staffId);
  if (existing) return existing;
  const next: StaffMonthBucket = {
    planned: new Set<string>(),
    present: new Set<string>(),
    absent: new Set<string>(),
    plannedMinutesByDate: new Map<string, number>(),
  };
  map.set(staffId, next);
  return next;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const restaurantId = safeText(
    searchParams.get("restaurantId") ||
      req.headers.get("x-tenant-id") ||
      req.headers.get("x-restaurant-id") ||
      "",
  );
  const month = safeText(searchParams.get("month") || "", 7);

  if (!restaurantId || !month) {
    return NextResponse.json(
      { ok: false, reason: "missing_scope" },
      { status: 400 },
    );
  }

  const range = getMonthRange(month);
  if (!range) {
    return NextResponse.json(
      { ok: false, reason: "invalid_month" },
      { status: 400 },
    );
  }

  try {
    const supabase = makeSupabase();

    const [staffRes, departmentsRes, shiftsRes, absencesRes] = await Promise.all([
      supabase
        .from("staff_people")
        .select("id,full_name,department_id,is_active,job_title")
        .eq("restaurant_id", restaurantId)
        .order("full_name", { ascending: true }),
      supabase
        .from("ops_departments")
        .select("id,name")
        .eq("restaurant_id", restaurantId),
      supabase
        .from("service_shifts")
        .select("id,service_date")
        .eq("restaurant_id", restaurantId)
        .gte("service_date", range.start)
        .lte("service_date", range.end),
      supabase
        .from("staff_absences")
        .select("staff_id,date_from,date_to,kind")
        .eq("restaurant_id", restaurantId)
        .lte("date_from", range.end)
        .gte("date_to", range.start),
    ]);

    if (staffRes.error) throw staffRes.error;
    if (departmentsRes.error) throw departmentsRes.error;
    if (shiftsRes.error) throw shiftsRes.error;
    if (absencesRes.error) throw absencesRes.error;

    const shifts = shiftsRes.data ?? [];
    const shiftIds = shifts.map((row) => row.id);
    const shiftDateById = new Map(shifts.map((row) => [row.id, row.service_date]));

    const [assignmentsRes, checkinsRes] = shiftIds.length
      ? await Promise.all([
          supabase
            .from("service_shift_assignments")
            .select("staff_id,shift_id,start_time,end_time")
            .eq("restaurant_id", restaurantId)
            .in("shift_id", shiftIds),
          supabase
            .from("service_shift_checkins")
            .select("staff_id,shift_id,service_date,check_in_at")
            .eq("restaurant_id", restaurantId)
            .in("shift_id", shiftIds),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
        ];

    if (assignmentsRes.error) throw assignmentsRes.error;
    if (checkinsRes.error) throw checkinsRes.error;

    const buckets = new Map<string, StaffMonthBucket>();

    for (const row of assignmentsRes.data ?? []) {
      const start = safeText(row.start_time || "00:00", 16);
      const end = safeText(row.end_time || "00:00", 16);
      const minutes = minutesBetween(start, end);
      if (minutes <= 0) continue;
      const serviceDate = shiftDateById.get(row.shift_id);
      if (!serviceDate) continue;
      const bucket = ensureBucket(buckets, row.staff_id);
      bucket.planned.add(serviceDate);
      bucket.plannedMinutesByDate.set(
        serviceDate,
        (bucket.plannedMinutesByDate.get(serviceDate) ?? 0) + minutes,
      );
    }

    for (const row of checkinsRes.data ?? []) {
      const serviceDate = row.service_date || shiftDateById.get(row.shift_id) || null;
      if (!serviceDate || serviceDate < range.start || serviceDate > range.end) continue;
      ensureBucket(buckets, row.staff_id).present.add(serviceDate);
    }

    for (const row of absencesRes.data ?? []) {
      const days = overlapMonthDays(
        row.date_from,
        row.date_to,
        range.start,
        range.end,
      );
      if (!days.length) continue;
      const bucket = ensureBucket(buckets, row.staff_id);
      for (const day of days) bucket.absent.add(day);
    }

    const departmentNameById = new Map(
      (departmentsRes.data ?? []).map((row) => [row.id, row.name]),
    );

    const monthDays = eachDate(range.start, range.end).map((date) => ({
      date,
      dayNumber: Number(date.slice(8, 10)),
      weekday: new Date(`${date}T00:00:00`).toLocaleDateString("it-IT", {
        weekday: "short",
      }),
    }));

    const rows = (staffRes.data ?? [])
      .map((staff) => {
        const bucket = buckets.get(staff.id) ?? {
          planned: new Set<string>(),
          present: new Set<string>(),
          absent: new Set<string>(),
          plannedMinutesByDate: new Map<string, number>(),
        };

        const plannedDates = sortedDates(bucket.planned);
        const presentDates = sortedDates(bucket.present);
        const absentDates = sortedDates(bucket.absent);
        const missingPresenceDates = plannedDates.filter(
          (date) => !bucket.present.has(date) && !bucket.absent.has(date),
        );
        const extraPresenceDates = presentDates.filter(
          (date) => !bucket.planned.has(date),
        );
        const conflictDates = presentDates.filter((date) => bucket.absent.has(date));
        const plannedMinutes = Array.from(bucket.plannedMinutesByDate.values()).reduce(
          (sum, value) => sum + value,
          0,
        );
        const dayCells = monthDays.map((day) => {
          const present = bucket.present.has(day.date);
          const absent = bucket.absent.has(day.date);
          const plannedMinutesForDay = bucket.plannedMinutesByDate.get(day.date) ?? 0;
          const absenceRow = (absencesRes.data ?? []).find(
            (row) =>
              row.staff_id === staff.id &&
              row.date_from <= day.date &&
              row.date_to >= day.date,
          );
          const rawKind = safeText(absenceRow?.kind, 40).toLowerCase();
          const absenceCode =
            rawKind.includes("ferie") ||
            rawKind.includes("rol") ||
            rawKind.includes("perm")
              ? "F"
              : rawKind.includes("mal") ||
                  rawKind.includes("infort") ||
                  rawKind.includes("matern") ||
                  rawKind.includes("mat")
                ? "M"
                : absent
                  ? "A"
                  : "";

          const status =
            present
              ? "present"
              : absenceCode === "F"
                ? "outside_plan"
                : absenceCode === "M"
                  ? "missing_presence"
                  : absenceCode === "A"
                    ? "absent"
                    : "empty";

          return {
            date: day.date,
            status,
            plannedMinutes: plannedMinutesForDay,
            code:
              status === "present"
                ? "P"
                : status === "outside_plan"
                  ? "F"
                  : status === "missing_presence"
                    ? "M"
                    : status === "absent"
                      ? "A"
                      : "",
          };
        });

        return {
          staffId: staff.id,
          fullName: staff.full_name,
          departmentId: staff.department_id,
          departmentName: staff.department_id
            ? (departmentNameById.get(staff.department_id) ?? null)
            : null,
          isActive: staff.is_active,
          jobTitle: staff.job_title,
          plannedDays: plannedDates.length,
          presentDays: presentDates.length,
          absenceDays: absentDates.length,
          plannedHours: Number((plannedMinutes / 60).toFixed(2)),
          missingPresenceDays: missingPresenceDates.length,
          extraPresenceDays: extraPresenceDates.length,
          conflictDays: conflictDates.length,
          plannedDates,
          presentDates,
          absentDates,
          missingPresenceDates,
          extraPresenceDates,
          conflictDates,
          dayCells,
        };
      })
      .filter(
        (row) =>
          row.isActive ||
          row.plannedDays > 0 ||
          row.presentDays > 0 ||
          row.absenceDays > 0,
      )
      .sort((a, b) => {
        const scoreA =
          a.missingPresenceDays * 10 + a.extraPresenceDays * 6 + a.conflictDays * 8;
        const scoreB =
          b.missingPresenceDays * 10 + b.extraPresenceDays * 6 + b.conflictDays * 8;
        if (scoreB !== scoreA) return scoreB - scoreA;
        if (a.departmentName !== b.departmentName) {
          return String(a.departmentName ?? "").localeCompare(String(b.departmentName ?? ""));
        }
        return a.fullName.localeCompare(b.fullName);
      });

    const summary = rows.reduce(
      (acc, row) => {
        acc.staffCount += 1;
        if (row.isActive) acc.activeStaffCount += 1;
        acc.plannedDays += row.plannedDays;
        acc.presentDays += row.presentDays;
        acc.absenceDays += row.absenceDays;
        acc.plannedHours += row.plannedHours;
        acc.missingPresenceDays += row.missingPresenceDays;
        acc.extraPresenceDays += row.extraPresenceDays;
        acc.conflictDays += row.conflictDays;
        return acc;
      },
      {
        staffCount: 0,
        activeStaffCount: 0,
        plannedDays: 0,
        presentDays: 0,
        absenceDays: 0,
        plannedHours: 0,
        missingPresenceDays: 0,
        extraPresenceDays: 0,
        conflictDays: 0,
      },
    );

    return NextResponse.json({
      ok: true,
      month,
      range,
      monthDays,
      summary,
      rows,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unexpected_error";
    return NextResponse.json(
      { ok: false, reason: message || "unexpected_error" },
      { status: 500 },
    );
  }
}
