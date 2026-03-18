//app/api/director2030/context/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const SERVICE_ORDER_MARKER = "WEPAX_SERVICE_ORDER_JSON_V1:";

type DirectorContextSection = {
  status: "ready" | "partial" | "missing";
  facts: string[];
};

type DirectorContext = {
  now: string; // ISO
  service_date: string; // YYYY-MM-DD
  horizon_minutes: number;
  signals: {
    expected_pax: number;
    tasks_total: number;
    departments_count: number;
    coverage_ratio: number; // 0..1
    checkin_ratio: number; // 0..1
    peak_window: string | null; // "HH:MM–HH:MM" or null
    peak_in_minutes: number | null; // minutes until peak start (if computable)
    briefing_excerpt: string | null; // short text
  };
  sections: {
    pre_service: DirectorContextSection;
    live_service: DirectorContextSection;
    post_service: DirectorContextSection;
  };
  facts: string[];
};

type ReorderDispatchMemorySummary = {
  count: number;
  latestTitle: string | null;
};

type AudioSignalSummary = {
  hasSignal: boolean;
  latestAt: string | null;
};

type HaccpMemorySummary = {
  alertsCount: number;
  overridesCount: number;
  followupsCount: number;
  latestAlertTitle: string | null;
  latestFollowupTitle: string | null;
};

function isoNow() {
  return new Date().toISOString();
}

function getTenantId(req: Request) {
  const t = req.headers.get("x-tenant-id")?.trim();
  return t || null;
}

function getParam(url: URL, k: string) {
  const v = url.searchParams.get(k)?.trim();
  return v || null;
}

function asInt(v: string | null, def: number) {
  if (!v) return def;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}

function makeSupabase() {
  const url = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";
  if (!url || !key) throw new Error("CONFIG");
  return createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-director2030-context" } },
  });
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function parseHHMMToMinutes(hhmm: string | null) {
  const s = (hhmm || "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function fmtWindow(a: string | null, b: string | null) {
  const aa = (a || "").trim();
  const bb = (b || "").trim();
  if (!aa && !bb) return null;
  if (aa && bb) return `${aa}–${bb}`;
  return aa || bb || null;
}

function formatTimeItalian(dateIso: string | null) {
  if (!dateIso) return null;
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return null;

  return d.toLocaleTimeString("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function deriveSectionStatus(facts: string[]): "ready" | "partial" | "missing" {
  if (facts.length === 0) return "missing";
  if (facts.length === 1) return "partial";
  return "ready";
}

function safeParseServiceOrder(notes?: string | null): {
  tasksTotal: number;
  departmentsCount: number;
} {
  if (!notes) return { tasksTotal: 0, departmentsCount: 0 };
  const idx = notes.indexOf(SERVICE_ORDER_MARKER);
  if (idx < 0) return { tasksTotal: 0, departmentsCount: 0 };

  const after = notes.slice(idx + SERVICE_ORDER_MARKER.length).trim();
  const start = after.indexOf("{");
  const end = after.lastIndexOf("}");
  if (start < 0 || end < 0 || end <= start) {
    return { tasksTotal: 0, departmentsCount: 0 };
  }

  const jsonStr = after.slice(start, end + 1);

  try {
    const obj = JSON.parse(jsonStr);
    let departmentsCount = 0;
    let tasksTotal = 0;

    if (obj && typeof obj === "object") {
      const depts = (obj.departments ?? obj.depts ?? obj.by_department) as any;

      if (depts && typeof depts === "object" && !Array.isArray(depts)) {
        const keys = Object.keys(depts);
        departmentsCount = keys.length;
        for (const k of keys) {
          const node = depts[k];
          const tasks = node?.tasks ?? node?.items ?? node?.orders;
          if (Array.isArray(tasks)) tasksTotal += tasks.length;
        }
      } else if (Array.isArray(depts)) {
        departmentsCount = depts.length;
        for (const d of depts) {
          const tasks = d?.tasks ?? d?.items ?? d?.orders;
          if (Array.isArray(tasks)) tasksTotal += tasks.length;
        }
      } else if (Array.isArray((obj as any).tasks)) {
        tasksTotal = (obj as any).tasks.length;
        departmentsCount = (obj as any).department_id ? 1 : 0;
      }
    }

    return { tasksTotal, departmentsCount };
  } catch {
    return { tasksTotal: 0, departmentsCount: 0 };
  }
}

async function tryLatestBriefingExcerpt(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  service_date: string,
): Promise<string | null> {
  const candidates = [
    {
      table: "ops_memory_items",
      select:
        "kind,title,summary,details,created_at,service_date,restaurant_id",
      dateField: "service_date",
      kindField: "kind",
      kinds: ["briefing", "debrief"],
      pick: (r: any) => (r?.summary || r?.title || r?.details || "") as string,
    },
    {
      table: "ops_audio_jobs",
      select: "kind,summary,transcript,created_at,service_date,restaurant_id",
      dateField: "service_date",
      kindField: "kind",
      kinds: ["briefing", "debrief"],
      pick: (r: any) => (r?.summary || r?.transcript || "") as string,
    },
    {
      table: "ops_audio_events",
      select: "kind,summary,details,created_at,service_date,restaurant_id",
      dateField: "service_date",
      kindField: "kind",
      kinds: ["briefing", "debrief"],
      pick: (r: any) => (r?.summary || r?.details || "") as string,
    },
  ] as const;

  for (const c of candidates) {
    const { data, error } = await supabase
      .from(c.table)
      .select(c.select)
      .eq("restaurant_id", restaurant_id)
      .eq(c.dateField, service_date)
      .in(c.kindField, c.kinds as any)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      if ((error as any).code === "42P01") continue;
      return null;
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (row) {
      const raw = (c.pick(row) || "").toString().trim();
      if (!raw) continue;
      return raw.length > 220 ? `${raw.slice(0, 220)}…` : raw;
    }
  }

  return null;
}

async function tryReorderDispatchMemorySummary(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  service_date: string,
): Promise<ReorderDispatchMemorySummary> {
  const { data, error } = await supabase
    .from("ops_memory_items")
    .select("title,created_at")
    .eq("restaurant_id", restaurant_id)
    .eq("service_date", service_date)
    .eq("kind", "reorder_dispatched")
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    return { count: 0, latestTitle: null };
  }

  const rows = Array.isArray(data) ? data : [];
  const latestTitleRaw =
    rows.length > 0 && typeof rows[0]?.title === "string"
      ? rows[0].title.trim()
      : "";

  return {
    count: rows.length,
    latestTitle: latestTitleRaw || null,
  };
}

async function tryHaccpMemorySummary(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  service_date: string,
): Promise<HaccpMemorySummary> {
  const { data, error } = await supabase
    .from("ops_memory_items")
    .select("kind,title,created_at")
    .eq("restaurant_id", restaurant_id)
    .eq("service_date", service_date)
    .in("kind", ["haccp_alert", "haccp_override", "haccp_followup"])
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    return {
      alertsCount: 0,
      overridesCount: 0,
      followupsCount: 0,
      latestAlertTitle: null,
      latestFollowupTitle: null,
    };
  }

  const rows = Array.isArray(data) ? data : [];

  const alerts = rows.filter((row) => String(row?.kind || "").trim() === "haccp_alert");
  const overrides = rows.filter((row) => String(row?.kind || "").trim() === "haccp_override");
  const followups = rows.filter((row) => String(row?.kind || "").trim() === "haccp_followup");

  const latestAlertTitleRaw =
    alerts.length > 0 && typeof alerts[0]?.title === "string" ? alerts[0].title.trim() : "";

  const latestFollowupTitleRaw =
    followups.length > 0 && typeof followups[0]?.title === "string"
      ? followups[0].title.trim()
      : "";

  return {
    alertsCount: alerts.length,
    overridesCount: overrides.length,
    followupsCount: followups.length,
    latestAlertTitle: latestAlertTitleRaw || null,
    latestFollowupTitle: latestFollowupTitleRaw || null,
  };
}

async function getShiftIdForServiceDate(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  service_date: string,
): Promise<string | null> {
  const { data: shiftRow, error: shiftError } = await supabase
    .from("service_shifts")
    .select("id")
    .eq("restaurant_id", restaurant_id)
    .eq("service_date", service_date)
    .maybeSingle();

  if (shiftError || !shiftRow?.id) return null;
  return String(shiftRow.id);
}

async function tryOpsAudioSignalSummary(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  service_date: string,
  kind: "briefing" | "debrief",
): Promise<AudioSignalSummary> {
  const shiftId = await getShiftIdForServiceDate(
    supabase,
    restaurant_id,
    service_date,
  );

  if (!shiftId) {
    return { hasSignal: false, latestAt: null };
  }

  const { data: row, error } = await supabase
    .from("ops_audio_jobs")
    .select("created_at")
    .eq("restaurant_id", restaurant_id)
    .eq("shift_id", shiftId)
    .eq("kind", kind)
    .eq("status", "done")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !row?.created_at) {
    return { hasSignal: false, latestAt: null };
  }

  return {
    hasSignal: true,
    latestAt: String(row.created_at),
  };
}

function estimateNeed(expectedPax: number) {
  return expectedPax <= 120
    ? 6
    : expectedPax <= 180
      ? 8
      : expectedPax <= 240
        ? 10
        : 12;
}

function safeResponse(out: DirectorContext) {
  return NextResponse.json(out, { status: 200 });
}

export async function GET(req: Request) {
  const tenantId = getTenantId(req);
  const url = new URL(req.url);

  const service_date = getParam(url, "date");
  const horizon = asInt(getParam(url, "horizon"), 120);

  if (!tenantId || !service_date) {
    return safeResponse({
      now: isoNow(),
      service_date: service_date || "—",
      horizon_minutes: horizon,
      signals: {
        expected_pax: 0,
        tasks_total: 0,
        departments_count: 0,
        coverage_ratio: 0,
        checkin_ratio: 0,
        peak_window: null,
        peak_in_minutes: null,
        briefing_excerpt: null,
      },
      sections: {
        pre_service: { status: "missing", facts: [] },
        live_service: { status: "missing", facts: [] },
        post_service: { status: "missing", facts: [] },
      },
      facts: [
        "Seleziona ristorante e data per caricare il contesto operativo.",
      ],
    });
  }

  try {
    const supabase = makeSupabase();

    const { data: shiftRow } = await supabase
      .from("service_shifts")
      .select("expected_pax,notes")
      .eq("restaurant_id", tenantId)
      .eq("service_date", service_date)
      .maybeSingle();

    const expectedPax = Number(shiftRow?.expected_pax ?? 0) || 0;
    const order = safeParseServiceOrder(
      (shiftRow?.notes ?? "") as string | null,
    );

    const [
      { data: assigns },
      { data: checkins },
      reorderMemory,
      haccpMemory,
      briefingSummary,
      debriefSummary,
    ] = await Promise.all([
      supabase
        .from("service_shift_assignments")
        .select("id,staff_id")
        .eq("restaurant_id", tenantId)
        .eq("service_date", service_date),
      supabase
        .from("service_shift_checkins")
        .select("staff_id,created_at")
        .eq("restaurant_id", tenantId)
        .eq("service_date", service_date),
      tryReorderDispatchMemorySummary(supabase, tenantId, service_date),
      tryHaccpMemorySummary(supabase, tenantId, service_date),
      tryOpsAudioSignalSummary(supabase, tenantId, service_date, "briefing"),
      tryOpsAudioSignalSummary(supabase, tenantId, service_date, "debrief"),
    ]);

    const assignedCount = assigns?.length ?? 0;
    const checkedInUnique = new Set(
      (checkins ?? []).map((c: any) => c?.staff_id).filter(Boolean),
    ).size;

    const need = estimateNeed(expectedPax);
    const coverageRatio = need > 0 ? clamp01(assignedCount / need) : 1;
    const checkinRatio = need > 0 ? clamp01(checkedInUnique / need) : 1;

    let peakStart: string | null = null;
    let peakEnd: string | null = null;
    const sumRes = await supabase
      .from("ops_shift_summary")
      .select("peak_start,peak_end")
      .eq("restaurant_id", tenantId)
      .eq("service_date", service_date)
      .maybeSingle();

    if (!sumRes.error && sumRes.data) {
      peakStart = (sumRes.data as any)?.peak_start ?? null;
      peakEnd = (sumRes.data as any)?.peak_end ?? null;
    }

    const peak_window = fmtWindow(peakStart, peakEnd);

    let peak_in_minutes: number | null = null;
    if (peakStart) {
      const peakM = parseHHMMToMinutes(peakStart);
      if (peakM !== null) {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, "0");
        const d = String(now.getDate()).padStart(2, "0");
        const todayIso = `${y}-${m}-${d}`;

        if (todayIso === service_date) {
          const nowM = now.getHours() * 60 + now.getMinutes();
          const delta = peakM - nowM;
          peak_in_minutes = Number.isFinite(delta) ? delta : null;
        }
      }
    }

    const briefing_excerpt = await tryLatestBriefingExcerpt(
      supabase,
      tenantId,
      service_date,
    );

    const preServiceFacts: string[] = [];
    if (briefingSummary.hasSignal) {
      preServiceFacts.push("Briefing pre-servizio disponibile");
    }
    const briefingTime = formatTimeItalian(briefingSummary.latestAt);
    if (briefingTime) {
      preServiceFacts.push(`Ultimo briefing registrato alle ${briefingTime}`);
    }
    if (expectedPax > 0) {
      preServiceFacts.push(`Pax previsti: ${expectedPax}`);
    }
    if (haccpMemory.alertsCount > 0) {
      preServiceFacts.push(`Alert HACCP del giorno: ${haccpMemory.alertsCount}`);
    }
    if (haccpMemory.followupsCount > 0) {
      preServiceFacts.push(`Follow-up HACCP aperti: ${haccpMemory.followupsCount}`);
    }

    const liveServiceFacts: string[] = [];
    if (order.tasksTotal > 0) {
      liveServiceFacts.push(`Service Orders: ${order.tasksTotal} task`);
    }
    if (assignedCount > 0) {
      liveServiceFacts.push(`Copertura pianificata: ${assignedCount} assegnazioni`);
    }
    if (checkedInUnique > 0) {
      liveServiceFacts.push(`Presenze registrate: ${checkedInUnique}`);
    }
    if (peak_window) {
      liveServiceFacts.push(`Finestra picco: ${peak_window}`);
    }
    if (haccpMemory.overridesCount > 0) {
      liveServiceFacts.push(`Override HACCP registrati: ${haccpMemory.overridesCount}`);
    }

    const postServiceFacts: string[] = [];
    if (debriefSummary.hasSignal) {
      postServiceFacts.push("Debrief di fine servizio disponibile");
    }
    const debriefTime = formatTimeItalian(debriefSummary.latestAt);
    if (debriefTime) {
      postServiceFacts.push(`Ultimo debrief registrato alle ${debriefTime}`);
    }
    if (reorderMemory.count > 0) {
      postServiceFacts.push(`Moduli riordino inviati oggi: ${reorderMemory.count}`);
    }
    if (reorderMemory.latestTitle) {
      postServiceFacts.push(`Ultimo riordino inviato: ${reorderMemory.latestTitle}`);
    }
    if (haccpMemory.latestAlertTitle) {
      postServiceFacts.push(`Ultimo alert HACCP: ${haccpMemory.latestAlertTitle}`);
    }
    if (haccpMemory.latestFollowupTitle) {
      postServiceFacts.push(`Ultimo follow-up HACCP: ${haccpMemory.latestFollowupTitle}`);
    }

    const facts: string[] = [];
    if (briefing_excerpt) facts.push("Briefing operativo disponibile");
    facts.push(...preServiceFacts, ...liveServiceFacts, ...postServiceFacts);

    if (!facts.length) facts.push("Nessun dato operativo inserito per oggi.");

    return safeResponse({
      now: isoNow(),
      service_date,
      horizon_minutes: Math.max(15, Math.min(360, horizon)),
      signals: {
        expected_pax: expectedPax,
        tasks_total: order.tasksTotal,
        departments_count: order.departmentsCount,
        coverage_ratio: coverageRatio,
        checkin_ratio: checkinRatio,
        peak_window,
        peak_in_minutes,
        briefing_excerpt,
      },
      sections: {
        pre_service: {
          status: deriveSectionStatus(preServiceFacts),
          facts: preServiceFacts,
        },
        live_service: {
          status: deriveSectionStatus(liveServiceFacts),
          facts: liveServiceFacts,
        },
        post_service: {
          status: deriveSectionStatus(postServiceFacts),
          facts: postServiceFacts,
        },
      },
      facts,
    });
  } catch {
    return safeResponse({
      now: isoNow(),
      service_date,
      horizon_minutes: Math.max(15, Math.min(360, horizon)),
      signals: {
        expected_pax: 0,
        tasks_total: 0,
        departments_count: 0,
        coverage_ratio: 0,
        checkin_ratio: 0,
        peak_window: null,
        peak_in_minutes: null,
        briefing_excerpt: null,
      },
      sections: {
        pre_service: { status: "missing", facts: [] },
        live_service: { status: "missing", facts: [] },
        post_service: { status: "missing", facts: [] },
      },
      facts: [
        "Contesto operativo non disponibile in questo momento. Riprova tra poco.",
      ],
    });
  }
}