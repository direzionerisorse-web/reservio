import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const SERVICE_ORDER_MARKER = "WEPAX_SERVICE_ORDER_JSON_V1:";

type DirectorContextSection = {
  status: "ready" | "partial" | "missing";
  facts: string[];
};

type HaccpDirectorSeverity = "none" | "attention" | "grave" | "critical";

type HaccpDirectorSignal = {
  severity: HaccpDirectorSeverity;
  label: string | null;
  summary: string | null;
  immediate_action: string | null;
  needs_manager: boolean;
  alerts_count: number;
  overrides_count: number;
  followups_count: number;
  dispatch_opened_count: number;
  dispatch_submitted_count: number;
};

type DirectorContext = {
  now: string; // ISO
  service_date: string; // YYYY-MM-DD
  horizon_minutes: number;
  service_start: ServiceStartStructuredSummary;
  signals: {
    expected_pax: number;
    tasks_total: number;
    departments_count: number;
    coverage_ratio: number; // 0..1
    checkin_ratio: number; // 0..1
    peak_window: string | null; // "HH:MM–HH:MM" or null
    peak_in_minutes: number | null; // minutes until peak start (if computable)
    briefing_excerpt: string | null; // short text
    haccp: HaccpDirectorSignal;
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

type ServiceStartStructuredSummary = {
  hasSignal: boolean;
  openingStatus: "regolare" | "con_anomalie" | null;
  completedDirectorChecks: number;
  totalDirectorChecks: number;
  answeredToolChecks: number;
  totalToolChecks: number;
  toolKoCount: number;
  haccpChecklistStatus: string | null;
  haccpMissingAssetCount: number;
  haccpOutOfRangeAssetCount: number;
};

type HaccpMemorySummary = {
  alertsCount: number;
  overridesCount: number;
  followupsCount: number;
  dispatchOpenedCount: number;
  dispatchSubmittedCount: number;
  latestAlertTitle: string | null;
  latestOverrideTitle: string | null;
  latestFollowupTitle: string | null;
  latestDispatchOpenedTitle: string | null;
  latestDispatchSubmittedTitle: string | null;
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

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readNumericField(source: Record<string, unknown> | null, key: string) {
  if (!source) return 0;
  const value = Number(source[key]);
  return Number.isFinite(value) ? value : 0;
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
      const depts = (obj.departments ?? obj.depts ?? obj.by_department) as
        | Record<string, unknown>
        | Array<unknown>
        | undefined;

      if (depts && typeof depts === "object" && !Array.isArray(depts)) {
        const keys = Object.keys(depts);
        departmentsCount = keys.length;
        for (const k of keys) {
          const node = (depts as Record<string, any>)[k];
          const tasks = node?.tasks ?? node?.items ?? node?.orders;
          if (Array.isArray(tasks)) tasksTotal += tasks.length;
        }
      } else if (Array.isArray(depts)) {
        departmentsCount = depts.length;
        for (const d of depts) {
          const row = d as any;
          const tasks = row?.tasks ?? row?.items ?? row?.orders;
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

function deriveHaccpDirectorSignal(
  haccpMemory: HaccpMemorySummary,
): HaccpDirectorSignal {
  const alerts = haccpMemory.alertsCount;
  const overrides = haccpMemory.overridesCount;
  const followups = haccpMemory.followupsCount;
  const dispatchOpened = haccpMemory.dispatchOpenedCount;
  const dispatchSubmitted = haccpMemory.dispatchSubmittedCount;

  if (alerts <= 0 && overrides <= 0 && followups <= 0) {
    return {
      severity: "none",
      label:
        dispatchSubmitted > 0
          ? "Flusso HACCP reparto attivo"
          : dispatchOpened > 0
            ? "Link HACCP reparto aperto"
            : null,
      summary:
        dispatchSubmitted > 0
          ? `Registrate ${dispatchSubmitted} risposte reparto HACCP nel turno.`
          : dispatchOpened > 0
            ? `Registrate ${dispatchOpened} aperture link HACCP reparto nel turno.`
            : null,
      immediate_action:
        dispatchOpened > dispatchSubmitted
          ? "Verificare che i reparti che hanno aperto il link completino davvero la compilazione."
          : null,
      needs_manager: false,
      alerts_count: alerts,
      overrides_count: overrides,
      followups_count: followups,
      dispatch_opened_count: dispatchOpened,
      dispatch_submitted_count: dispatchSubmitted,
    };
  }

  if (alerts > 0 && overrides > 0) {
    return {
      severity: "grave",
      label: "Criticità HACCP presa in carico",
      summary:
        followups > 0
          ? `Presenti ${alerts} alert HACCP con ${followups} follow-up aperti e ${overrides} presa in carico responsabile già registrata.`
          : `Presenti ${alerts} alert HACCP con ${overrides} presa in carico responsabile già registrata.`,
      immediate_action:
        "Verificare che motivo override, nota obbligatoria, follow-up e chiusura operativa siano coerenti e completi.",
      needs_manager: true,
      alerts_count: alerts,
      overrides_count: overrides,
      followups_count: followups,
      dispatch_opened_count: dispatchOpened,
      dispatch_submitted_count: dispatchSubmitted,
    };
  }

  if (alerts > 0 && followups > 0) {
    return {
      severity: "grave",
      label: "Anomalia HACCP da seguire",
      summary: `Presenti ${alerts} alert HACCP con ${followups} follow-up aperti da chiudere.`,
      immediate_action:
        "Controllare che i follow-up aperti abbiano responsabile, nota chiara e chiusura operativa nel turno.",
      needs_manager: true,
      alerts_count: alerts,
      overrides_count: overrides,
      followups_count: followups,
      dispatch_opened_count: dispatchOpened,
      dispatch_submitted_count: dispatchSubmitted,
    };
  }

  if (alerts > 0) {
    return {
      severity: "critical",
      label: "Criticità HACCP aperta",
      summary: `Presenti ${alerts} alert HACCP aperti senza follow-up né presa in carico responsabile.`,
      immediate_action:
        "Verificare subito reparto e attrezzatura coinvolta, registrare azione correttiva o presa in carico formale del responsabile.",
      needs_manager: true,
      alerts_count: alerts,
      overrides_count: overrides,
      followups_count: followups,
      dispatch_opened_count: dispatchOpened,
      dispatch_submitted_count: dispatchSubmitted,
    };
  }

  if (followups > 0 && overrides > 0) {
    return {
      severity: "attention",
      label: "Follow-up HACCP preso in carico",
      summary: `Presenti ${followups} follow-up HACCP con ${overrides} presa in carico responsabile registrata.`,
      immediate_action:
        "Verificare che il follow-up venga chiuso davvero e non resti sospeso tra i turni.",
      needs_manager: true,
      alerts_count: alerts,
      overrides_count: overrides,
      followups_count: followups,
      dispatch_opened_count: dispatchOpened,
      dispatch_submitted_count: dispatchSubmitted,
    };
  }

  if (followups > 0) {
    return {
      severity: "attention",
      label: "Follow-up HACCP aperto",
      summary: `Presenti ${followups} follow-up HACCP da riprendere nel turno.`,
      immediate_action:
        "Verificare stato presa in carico e completare la chiusura operativa del follow-up.",
      needs_manager: false,
      alerts_count: alerts,
      overrides_count: overrides,
      followups_count: followups,
      dispatch_opened_count: dispatchOpened,
      dispatch_submitted_count: dispatchSubmitted,
    };
  }

  return {
    severity: "attention",
    label: "Intervento HACCP tracciato",
    summary: `Registrati ${overrides} override HACCP nel turno senza alert attivi visibili.`,
    immediate_action:
      "Verificare motivo, autore e nota obbligatoria dell’intervento responsabile e controllare se resta qualcosa da chiudere.",
    needs_manager: true,
    alerts_count: alerts,
    overrides_count: overrides,
    followups_count: followups,
    dispatch_opened_count: dispatchOpened,
    dispatch_submitted_count: dispatchSubmitted,
  };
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
      if ((error as { code?: string }).code === "42P01") continue;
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
    .in("kind", [
      "haccp_alert",
      "haccp_override",
      "haccp_followup",
      "haccp_dispatch_opened",
      "haccp_dispatch_submitted",
    ])
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return {
      alertsCount: 0,
      overridesCount: 0,
      followupsCount: 0,
      dispatchOpenedCount: 0,
      dispatchSubmittedCount: 0,
      latestAlertTitle: null,
      latestOverrideTitle: null,
      latestFollowupTitle: null,
      latestDispatchOpenedTitle: null,
      latestDispatchSubmittedTitle: null,
    };
  }

  const rows = Array.isArray(data) ? data : [];

  const alerts = rows.filter(
    (row) => String(row?.kind || "").trim() === "haccp_alert",
  );
  const overrides = rows.filter(
    (row) => String(row?.kind || "").trim() === "haccp_override",
  );
  const followups = rows.filter(
    (row) => String(row?.kind || "").trim() === "haccp_followup",
  );
  const dispatchOpened = rows.filter(
    (row) => String(row?.kind || "").trim() === "haccp_dispatch_opened",
  );
  const dispatchSubmitted = rows.filter(
    (row) => String(row?.kind || "").trim() === "haccp_dispatch_submitted",
  );

  const latestAlertTitleRaw =
    alerts.length > 0 && typeof alerts[0]?.title === "string"
      ? alerts[0].title.trim()
      : "";

  const latestOverrideTitleRaw =
    overrides.length > 0 && typeof overrides[0]?.title === "string"
      ? overrides[0].title.trim()
      : "";

  const latestFollowupTitleRaw =
    followups.length > 0 && typeof followups[0]?.title === "string"
      ? followups[0].title.trim()
      : "";

  const latestDispatchOpenedTitleRaw =
    dispatchOpened.length > 0 && typeof dispatchOpened[0]?.title === "string"
      ? dispatchOpened[0].title.trim()
      : "";

  const latestDispatchSubmittedTitleRaw =
    dispatchSubmitted.length > 0 && typeof dispatchSubmitted[0]?.title === "string"
      ? dispatchSubmitted[0].title.trim()
      : "";

  return {
    alertsCount: alerts.length,
    overridesCount: overrides.length,
    followupsCount: followups.length,
    dispatchOpenedCount: dispatchOpened.length,
    dispatchSubmittedCount: dispatchSubmitted.length,
    latestAlertTitle: latestAlertTitleRaw || null,
    latestOverrideTitle: latestOverrideTitleRaw || null,
    latestFollowupTitle: latestFollowupTitleRaw || null,
    latestDispatchOpenedTitle: latestDispatchOpenedTitleRaw || null,
    latestDispatchSubmittedTitle: latestDispatchSubmittedTitleRaw || null,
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

async function tryServiceStartStructuredSummary(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  service_date: string,
): Promise<ServiceStartStructuredSummary> {
  const { data, error } = await supabase
    .from("ops_memory_items")
    .select("evidence")
    .eq("restaurant_id", restaurant_id)
    .eq("service_date", service_date)
    .eq("kind", "shift_opened")
    .eq("source", "service_start_page")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data?.evidence) {
    return {
      hasSignal: false,
      openingStatus: null,
      completedDirectorChecks: 0,
      totalDirectorChecks: 0,
      answeredToolChecks: 0,
      totalToolChecks: 0,
      toolKoCount: 0,
      haccpChecklistStatus: null,
      haccpMissingAssetCount: 0,
      haccpOutOfRangeAssetCount: 0,
    };
  }

  const evidence = asRecord(data.evidence);
  const directorChecks = asRecord(evidence?.director_checks);
  const toolChecks = asRecord(evidence?.tool_checks);
  const haccp = asRecord(evidence?.haccp);
  const opening = asRecord(evidence?.opening);

  const openingStatusRaw = opening?.status;
  const openingStatus =
    openingStatusRaw === "regolare" || openingStatusRaw === "con_anomalie"
      ? openingStatusRaw
      : null;

  const haccpChecklistStatus =
    typeof haccp?.opening_checklist_status === "string"
      ? haccp.opening_checklist_status
      : null;

  return {
    hasSignal: true,
    openingStatus,
    completedDirectorChecks: readNumericField(directorChecks, "completed"),
    totalDirectorChecks: readNumericField(directorChecks, "total"),
    answeredToolChecks: readNumericField(toolChecks, "answered"),
    totalToolChecks: readNumericField(toolChecks, "total"),
    toolKoCount: readNumericField(toolChecks, "ko_count"),
    haccpChecklistStatus,
    haccpMissingAssetCount: readNumericField(haccp, "missing_asset_count"),
    haccpOutOfRangeAssetCount: readNumericField(
      haccp,
      "out_of_range_asset_count",
    ),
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
      service_start: {
        hasSignal: false,
        openingStatus: null,
        completedDirectorChecks: 0,
        totalDirectorChecks: 0,
        answeredToolChecks: 0,
        totalToolChecks: 0,
        toolKoCount: 0,
        haccpChecklistStatus: null,
        haccpMissingAssetCount: 0,
        haccpOutOfRangeAssetCount: 0,
      },
      signals: {
        expected_pax: 0,
        tasks_total: 0,
        departments_count: 0,
        coverage_ratio: 0,
        checkin_ratio: 0,
        peak_window: null,
        peak_in_minutes: null,
        briefing_excerpt: null,
        haccp: {
          severity: "none",
          label: null,
          summary: null,
          immediate_action: null,
          needs_manager: false,
          alerts_count: 0,
          overrides_count: 0,
          followups_count: 0,
          dispatch_opened_count: 0,
          dispatch_submitted_count: 0,
        },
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
      serviceStartSummary,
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
      tryServiceStartStructuredSummary(supabase, tenantId, service_date),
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
      peakStart = (sumRes.data as { peak_start?: string | null })?.peak_start ?? null;
      peakEnd = (sumRes.data as { peak_end?: string | null })?.peak_end ?? null;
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

    const haccpSignal = deriveHaccpDirectorSignal(haccpMemory);

    const preServiceFacts: string[] = [];
    if (serviceStartSummary.hasSignal) {
      if (serviceStartSummary.openingStatus === "con_anomalie") {
        preServiceFacts.push("Start Wizard chiuso con anomalie dichiarate");
      } else if (serviceStartSummary.openingStatus === "regolare") {
        preServiceFacts.push("Start Wizard chiuso regolarmente");
      }

      if (serviceStartSummary.totalDirectorChecks > 0) {
        preServiceFacts.push(
          `Controlli avvio chiusi: ${serviceStartSummary.completedDirectorChecks}/${serviceStartSummary.totalDirectorChecks}`,
        );
      }

      if (serviceStartSummary.totalToolChecks > 0) {
        preServiceFacts.push(
          `Verifiche strumenti: ${serviceStartSummary.answeredToolChecks}/${serviceStartSummary.totalToolChecks}`,
        );
      }
    }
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
    if (haccpSignal.label) {
      preServiceFacts.push(`Stato HACCP: ${haccpSignal.label}`);
    }
    if (haccpSignal.summary) {
      preServiceFacts.push(haccpSignal.summary);
    }
    if (haccpMemory.dispatchSubmittedCount > 0) {
      preServiceFacts.push(
        `Risposte reparto HACCP già compilate: ${haccpMemory.dispatchSubmittedCount}`,
      );
    } else if (haccpMemory.dispatchOpenedCount > 0) {
      preServiceFacts.push(
        `Link reparto HACCP già aperti: ${haccpMemory.dispatchOpenedCount}`,
      );
    }

    const liveServiceFacts: string[] = [];
    if (serviceStartSummary.toolKoCount > 0) {
      liveServiceFacts.push(
        serviceStartSummary.toolKoCount === 1
          ? "1 criticità strumenti ancora tracciata in avvio"
          : `${serviceStartSummary.toolKoCount} criticità strumenti ancora tracciate in avvio`,
      );
    }
    if (
      serviceStartSummary.haccpChecklistStatus &&
      serviceStartSummary.haccpChecklistStatus !== "completed"
    ) {
      liveServiceFacts.push("Checklist HACCP di apertura non ancora chiusa");
    }
    if (serviceStartSummary.haccpMissingAssetCount > 0) {
      liveServiceFacts.push(
        serviceStartSummary.haccpMissingAssetCount === 1
          ? "1 temperatura HACCP ancora mancante"
          : `${serviceStartSummary.haccpMissingAssetCount} temperature HACCP ancora mancanti`,
      );
    }
    if (serviceStartSummary.haccpOutOfRangeAssetCount > 0) {
      liveServiceFacts.push(
        serviceStartSummary.haccpOutOfRangeAssetCount === 1
          ? "1 asset HACCP ancora fuori range"
          : `${serviceStartSummary.haccpOutOfRangeAssetCount} asset HACCP ancora fuori range`,
      );
    }
    if (order.tasksTotal > 0) {
      liveServiceFacts.push(`Service Orders: ${order.tasksTotal} task`);
    }
    if (assignedCount > 0) {
      liveServiceFacts.push(
        `Copertura pianificata: ${assignedCount} assegnazioni`,
      );
    }
    if (checkedInUnique > 0) {
      liveServiceFacts.push(`Presenze registrate: ${checkedInUnique}`);
    }
    if (peak_window) {
      liveServiceFacts.push(`Finestra picco: ${peak_window}`);
    }
    if (haccpMemory.overridesCount > 0) {
      liveServiceFacts.push(
        `Override HACCP registrati: ${haccpMemory.overridesCount}`,
      );
    }
    if (haccpMemory.dispatchOpenedCount > 0) {
      liveServiceFacts.push(
        `Aperture link reparto HACCP: ${haccpMemory.dispatchOpenedCount}`,
      );
    }
    if (haccpMemory.dispatchSubmittedCount > 0) {
      liveServiceFacts.push(
        `Compilazioni reparto HACCP: ${haccpMemory.dispatchSubmittedCount}`,
      );
    }
    if (haccpSignal.immediate_action) {
      liveServiceFacts.push(`Azione suggerita: ${haccpSignal.immediate_action}`);
    }
    if (haccpSignal.needs_manager) {
      liveServiceFacts.push(
        "Serve verifica responsabile o direzione sulle criticità HACCP del turno",
      );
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
      postServiceFacts.push(
        `Moduli riordino inviati oggi: ${reorderMemory.count}`,
      );
    }
    if (reorderMemory.latestTitle) {
      postServiceFacts.push(
        `Ultimo riordino inviato: ${reorderMemory.latestTitle}`,
      );
    }
    if (haccpMemory.latestAlertTitle) {
      postServiceFacts.push(
        `Ultimo alert HACCP: ${haccpMemory.latestAlertTitle}`,
      );
    }
    if (haccpMemory.latestOverrideTitle) {
      postServiceFacts.push(
        `Ultima presa in carico HACCP: ${haccpMemory.latestOverrideTitle}`,
      );
    }
    if (haccpMemory.latestFollowupTitle) {
      postServiceFacts.push(
        `Ultimo follow-up HACCP: ${haccpMemory.latestFollowupTitle}`,
      );
    }
    if (haccpMemory.latestDispatchOpenedTitle) {
      postServiceFacts.push(
        `Ultima apertura link HACCP reparto: ${haccpMemory.latestDispatchOpenedTitle}`,
      );
    }
    if (haccpMemory.latestDispatchSubmittedTitle) {
      postServiceFacts.push(
        `Ultima risposta reparto HACCP: ${haccpMemory.latestDispatchSubmittedTitle}`,
      );
    }

    const facts: string[] = [];
    if (briefing_excerpt) facts.push("Briefing operativo disponibile");
    if (haccpSignal.label) {
      facts.push(`Priorità HACCP: ${haccpSignal.label}`);
    }
    if (haccpSignal.summary) {
      facts.push(haccpSignal.summary);
    }
    if (haccpMemory.dispatchSubmittedCount > 0) {
      facts.push(
        `Risposte reparto HACCP registrate oggi: ${haccpMemory.dispatchSubmittedCount}`,
      );
    } else if (haccpMemory.dispatchOpenedCount > 0) {
      facts.push(
        `Link reparto HACCP aperti oggi: ${haccpMemory.dispatchOpenedCount}`,
      );
    }
    if (haccpSignal.immediate_action) {
      facts.push(`Da fare ora: ${haccpSignal.immediate_action}`);
    }
    if (haccpMemory.latestAlertTitle) {
      facts.push(`Segnale HACCP più recente: ${haccpMemory.latestAlertTitle}`);
    } else if (haccpMemory.latestOverrideTitle) {
      facts.push(`Presa in carico più recente: ${haccpMemory.latestOverrideTitle}`);
    } else if (haccpMemory.latestFollowupTitle) {
      facts.push(`Follow-up HACCP più recente: ${haccpMemory.latestFollowupTitle}`);
    } else if (haccpMemory.latestDispatchSubmittedTitle) {
      facts.push(`Ultima risposta reparto HACCP: ${haccpMemory.latestDispatchSubmittedTitle}`);
    } else if (haccpMemory.latestDispatchOpenedTitle) {
      facts.push(`Ultima apertura link HACCP reparto: ${haccpMemory.latestDispatchOpenedTitle}`);
    }
    facts.push(...preServiceFacts, ...liveServiceFacts, ...postServiceFacts);

    if (!facts.length) facts.push("Nessun dato operativo inserito per oggi.");

    return safeResponse({
      now: isoNow(),
      service_date,
      horizon_minutes: Math.max(15, Math.min(360, horizon)),
      service_start: serviceStartSummary,
      signals: {
        expected_pax: expectedPax,
        tasks_total: order.tasksTotal,
        departments_count: order.departmentsCount,
        coverage_ratio: coverageRatio,
        checkin_ratio: checkinRatio,
        peak_window,
        peak_in_minutes,
        briefing_excerpt,
        haccp: haccpSignal,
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
      service_start: {
        hasSignal: false,
        openingStatus: null,
        completedDirectorChecks: 0,
        totalDirectorChecks: 0,
        answeredToolChecks: 0,
        totalToolChecks: 0,
        toolKoCount: 0,
        haccpChecklistStatus: null,
        haccpMissingAssetCount: 0,
        haccpOutOfRangeAssetCount: 0,
      },
      signals: {
        expected_pax: 0,
        tasks_total: 0,
        departments_count: 0,
        coverage_ratio: 0,
        checkin_ratio: 0,
        peak_window: null,
        peak_in_minutes: null,
        briefing_excerpt: null,
        haccp: {
          severity: "none",
          label: null,
          summary: null,
          immediate_action: null,
          needs_manager: false,
          alerts_count: 0,
          overrides_count: 0,
          followups_count: 0,
          dispatch_opened_count: 0,
          dispatch_submitted_count: 0,
        },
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
