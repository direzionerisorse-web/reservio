import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type DirectorStatus = "ok" | "warn" | "crit";

type DirectorSummary = {
  status: DirectorStatus;
  title: string;
  hints: string[];
  updated_at: string; // ISO
};

const SERVICE_ORDER_MARKER = "WEPAX_SERVICE_ORDER_JSON_V1:";

function isoNow() {
  return new Date().toISOString();
}

function getTenantId(req: Request) {
  const a = req.headers.get("x-tenant-id")?.trim();
  const b = req.headers.get("x-restaurant-id")?.trim();
  return a || b || null;
}

function getDateParam(url: URL) {
  const d = url.searchParams.get("date")?.trim();
  return d || null;
}

function makeSupabase() {
  const url = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !key) {
    // Non esponiamo motivi tecnici: torniamo un client “vuoto” che farà fallire soft
    // (verrà intercettato dal catch con risposta SaaS-safe)
    throw new Error("CONFIG");
  }

  return createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-director2030" } },
  });
}

function clampHints(hints: string[]) {
  return hints.filter(Boolean).slice(0, 3);
}

// ===========================
// Director runtime (DB-backed)
// ===========================

type RuntimeStatus =
  | "idle"
  | "sending"
  | "ok"
  | "error"
  | "disabled"
  | "cooldown";
type RuntimeSeverity = "info" | "warn" | "critical";

type DirectorRuntime = {
  status: RuntimeStatus;
  lastAttemptAt?: string | null;
  lastOkAt?: string | null;
  lastErrorAt?: string | null;
  lastErrorMsg?: string | null;
  cooldownUntil?: string | null;
  lastKind?: string | null;
  lastSeverity?: RuntimeSeverity | null;
  sentCount?: number | null;
  dedupKey?: string | null;
};

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

type DirectorStateRow = {
  state_json: Json;
  version: number | null;
};

function severityFromSummaryStatus(s: DirectorStatus): RuntimeSeverity {
  if (s === "crit") return "critical";
  if (s === "warn") return "warn";
  return "info";
}

function asObjectJson(v: Json): Record<string, Json> {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return v as Record<string, Json>;
  }
  return {};
}

function safeNum(v: unknown, fallback = 0) {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function hasWorkedShift(row: any) {
  const start = String(row?.start_time ?? "").trim();
  const end = String(row?.end_time ?? "").trim();
  if (!start || !end) return false;
  return !start.startsWith("00:00") && !end.startsWith("00:00") && start !== end;
}

async function writeDirectorRuntime(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  patch: Partial<DirectorRuntime> & { status: RuntimeStatus },
) {
  // best-effort: non deve mai rompere la risposta UI
  try {
    const now = isoNow();

    const { data: stRowRaw, error: stErr } = await supabase
      .from("ops_director_state")
      .select("state_json,version")
      .eq("restaurant_id", restaurant_id)
      .eq("scope", "global")
      .maybeSingle();

    let prevState: Record<string, Json> = {};
    let prevVersion = 0;

    if (!stErr && stRowRaw) {
      const stRow = stRowRaw as DirectorStateRow;
      prevState = asObjectJson(stRow.state_json);
      prevVersion = safeNum(stRow.version, 0);
    }

    const prevRuntime = asObjectJson(
      prevState["runtime"] as Json,
    ) as unknown as Partial<DirectorRuntime>;

    const nextRuntime: DirectorRuntime = {
      status: patch.status,
      lastAttemptAt: patch.lastAttemptAt ?? now,
      lastOkAt:
        patch.lastOkAt ??
        (patch.status === "ok" ? now : (prevRuntime.lastOkAt ?? null)),
      lastErrorAt:
        patch.lastErrorAt ??
        (patch.status === "error" ? now : (prevRuntime.lastErrorAt ?? null)),
      lastErrorMsg:
        patch.lastErrorMsg !== undefined
          ? patch.lastErrorMsg
          : patch.status === "ok"
            ? null
            : (prevRuntime.lastErrorMsg ?? null),
      cooldownUntil: patch.cooldownUntil ?? prevRuntime.cooldownUntil ?? null,
      lastKind: patch.lastKind ?? prevRuntime.lastKind ?? null,
      lastSeverity: patch.lastSeverity ?? prevRuntime.lastSeverity ?? null,
      sentCount:
        patch.sentCount !== undefined
          ? patch.sentCount
          : (prevRuntime.sentCount ?? null),
      dedupKey: patch.dedupKey ?? prevRuntime.dedupKey ?? null,
    };

    const nextState: Record<string, Json> = {
      ...prevState,
      runtime: nextRuntime as unknown as Json,
    };

    await supabase.from("ops_director_state").upsert(
      {
        restaurant_id,
        scope: "global",
        version: prevVersion > 0 ? prevVersion + 1 : 1,
        last_event_at: now,
        state_json: nextState as unknown as Json,
        updated_at: now,
      },
      { onConflict: "restaurant_id,scope" },
    );
  } catch {
    // swallow
  }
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
  if (start < 0 || end < 0 || end <= start)
    return { tasksTotal: 0, departmentsCount: 0 };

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

async function tryLatestBriefingOrDebrief(
  supabase: ReturnType<typeof makeSupabase>,
  restaurant_id: string,
  service_date: string,
): Promise<{ ok: boolean; text?: string; updated_at?: string }> {
  const candidates = [
    {
      table: "ops_memory_items",
      select:
        "kind,title,summary,details,created_at,updated_at,service_date,restaurant_id",
      dateField: "service_date",
      kindField: "kind",
      kinds: ["briefing", "debrief"],
      mapper: (r: any) => ({
        text: r?.summary || r?.title || r?.details || "",
        updated_at: r?.updated_at || r?.created_at || null,
      }),
    },
    {
      table: "ops_audio_jobs",
      select:
        "kind,summary,transcript,created_at,updated_at,service_date,restaurant_id",
      dateField: "service_date",
      kindField: "kind",
      kinds: ["briefing", "debrief"],
      mapper: (r: any) => ({
        text: r?.summary || r?.transcript || "",
        updated_at: r?.updated_at || r?.created_at || null,
      }),
    },
    {
      table: "ops_audio_events",
      select:
        "kind,summary,details,created_at,updated_at,service_date,restaurant_id",
      dateField: "service_date",
      kindField: "kind",
      kinds: ["briefing", "debrief"],
      mapper: (r: any) => ({
        text: r?.summary || r?.details || "",
        updated_at: r?.updated_at || r?.created_at || null,
      }),
    },
  ];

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
      // Se la tabella non è disponibile in quel tenant/ambiente, passiamo oltre senza rumore
      if ((error as any).code === "42P01") continue;
      // Qualsiasi altro caso: fallback soft
      return { ok: false };
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (row) {
      const mapped = c.mapper(row);
      const text = (mapped.text || "").toString().trim();
      if (text) {
        return {
          ok: true,
          text: text.length > 220 ? text.slice(0, 220) + "…" : text,
          updated_at: mapped.updated_at || isoNow(),
        };
      }
    }
  }

  return { ok: false };
}

function deriveStatus(params: {
  expectedPax: number;
  tasksTotal: number;
  coverageRatio: number; // 0..1
  checkinRatio: number; // 0..1
}) {
  const hints: string[] = [];

  const lowCoverage = params.coverageRatio < 0.75;
  const veryLowCoverage = params.coverageRatio < 0.55;

  const lowCheckin = params.checkinRatio < 0.5;
  const veryLowCheckin = params.checkinRatio < 0.25;

  const heavyLoad = params.expectedPax >= 160;
  const veryHeavyLoad = params.expectedPax >= 220;

  const tasksBusy = params.tasksTotal >= 18;
  const tasksVeryBusy = params.tasksTotal >= 30;

  let status: DirectorStatus = "ok";

  if (veryLowCoverage && (heavyLoad || tasksBusy)) status = "crit";
  if (veryLowCheckin && veryHeavyLoad) status = "crit";
  if (tasksVeryBusy && veryLowCoverage) status = "crit";

  if (status !== "crit") {
    if (lowCoverage && (heavyLoad || tasksBusy)) status = "warn";
    else if (lowCheckin && heavyLoad) status = "warn";
    else if (tasksBusy && lowCoverage) status = "warn";
  }

  if (lowCoverage) {
    const pct = Math.round(params.coverageRatio * 100);
    hints.push(
      `Copertura stimata ${pct}%. Valuta un rinforzo sul reparto più esposto o semplifica i compiti non urgenti.`,
    );
  }

  if (lowCheckin) {
    const pct = Math.round(params.checkinRatio * 100);
    hints.push(
      `Presenze registrate ${pct}%. Verifica chi manca e prepara una sostituzione rapida.`,
    );
  }

  if (veryHeavyLoad) {
    hints.push(
      `Carico alto (pax previsti ${params.expectedPax}). Prepara un piano B e allinea i tempi tra cucina e sala.`,
    );
  } else if (heavyLoad) {
    hints.push(
      `Carico sostenuto (pax previsti ${params.expectedPax}). Allinea apertura reparti e turni di picco.`,
    );
  }

  if (tasksVeryBusy) {
    hints.push(
      `Service Orders molto pieni (${params.tasksTotal}). Fai triage: priorità, owner per reparto e deleghe chiare.`,
    );
  } else if (tasksBusy) {
    hints.push(
      `Service Orders impegnativi (${params.tasksTotal}). Assegna un owner per reparto e chiudi i punti critici prima del picco.`,
    );
  }

  return { status, hints: clampHints(hints) };
}

function pickUpdatedAt(a?: string | null, b?: string | null) {
  const da = a ? Date.parse(a) : 0;
  const db = b ? Date.parse(b) : 0;
  const pick = Math.max(da || 0, db || 0);
  return pick ? new Date(pick).toISOString() : isoNow();
}

function safeResponse(out: DirectorSummary) {
  // SaaS-ready: contratto stabile, niente rumore, sempre 200
  return NextResponse.json(out, { status: 200 });
}

export async function GET(req: Request) {
  const tenantId = getTenantId(req);
  const url = new URL(req.url);
  const service_date = getDateParam(url);

  // SaaS-ready: niente errori “tecnici” verso UI
  if (!tenantId || !service_date) {
    return safeResponse({
      status: "warn",
      title: "Director 2030",
      hints: [
        "Seleziona ristorante e data per vedere la sintesi del servizio.",
      ],
      updated_at: isoNow(),
    });
  }

  try {
    const supabase = makeSupabase();

    const { data: shiftRow } = await supabase
      .from("service_shifts")
      .select("id,expected_pax,notes,updated_at,created_at")
      .eq("restaurant_id", tenantId)
      .eq("service_date", service_date)
      .maybeSingle();

    const shiftId = String((shiftRow as any)?.id ?? "").trim();
    const expectedPax = Number(shiftRow?.expected_pax ?? 0) || 0;
    const notes = (shiftRow?.notes ?? "") as string | null;

    const serviceOrder = safeParseServiceOrder(notes);
    const tasksTotal = serviceOrder.tasksTotal;

    const { data: assigns } = shiftId
      ? await supabase
          .from("service_shift_assignments")
          .select("id,staff_id,start_time,end_time")
          .eq("restaurant_id", tenantId)
          .eq("shift_id", shiftId)
      : { data: [] as any[] };

    const { data: checkins } = await supabase
      .from("service_shift_checkins")
      .select("staff_id,created_at")
      .eq("restaurant_id", tenantId)
      .eq("service_date", service_date);

    const { data: absences } = await supabase
      .from("staff_absences")
      .select("staff_id,kind")
      .eq("restaurant_id", tenantId)
      .lte("date_from", service_date)
      .gte("date_to", service_date);

    const assignedStaffIds = new Set(
      (assigns ?? [])
        .filter(hasWorkedShift)
        .map((a: any) => String(a?.staff_id ?? "").trim())
        .filter(Boolean),
    );
    const assignedCount = assignedStaffIds.size;
    const checkedInUnique = new Set(
      (checkins ?? []).map((c: any) => c?.staff_id).filter(Boolean),
    ).size;
    const checkedInIds = new Set(
      (checkins ?? [])
        .map((c: any) => String(c?.staff_id ?? "").trim())
        .filter(Boolean),
    );
    const absentIds = new Set(
      (absences ?? [])
        .map((a: any) => String(a?.staff_id ?? "").trim())
        .filter(Boolean),
    );
    let missingPresenceCount = 0;
    for (const staffId of assignedStaffIds) {
      if (!checkedInIds.has(staffId) && !absentIds.has(staffId)) {
        missingPresenceCount += 1;
      }
    }

    const need =
      expectedPax <= 120
        ? 6
        : expectedPax <= 180
          ? 8
          : expectedPax <= 240
            ? 10
            : 12;

    const coverageRatio = need > 0 ? Math.min(1, assignedCount / need) : 1;
    const checkinRatio = need > 0 ? Math.min(1, checkedInUnique / need) : 1;

    const brief = await tryLatestBriefingOrDebrief(
      supabase,
      tenantId,
      service_date,
    );

    const derived = deriveStatus({
      expectedPax,
      tasksTotal,
      coverageRatio,
      checkinRatio,
    });

    const titleParts: string[] = [];
    if (derived.status === "ok") titleParts.push("Servizio sotto controllo");
    if (derived.status === "warn") titleParts.push("Attenzione operativa");
    if (derived.status === "crit") titleParts.push("Priorità alta");

    titleParts.push(`Pax previsti: ${expectedPax || "n/d"}`);
    if (tasksTotal) titleParts.push(`Task: ${tasksTotal}`);

    const hints = [...derived.hints];

    if (brief.ok && brief.text) {
      hints.unshift(brief.text);
    } else {
      hints.push("Briefing operativo non ancora disponibile per oggi.");
    }

    if (assignedCount > 0 && missingPresenceCount > 0) {
      hints.unshift(
        `Promemoria staff: a fine servizio trascrivi le presenze. Mancano ${missingPresenceCount} su ${assignedCount} persone in turno.`,
      );
    }

    // runtime write (best-effort) - merge su ops_director_state.state_json.runtime
    await writeDirectorRuntime(supabase, tenantId, {
      status: "ok",
      lastKind: "staff_summary",
      lastSeverity: severityFromSummaryStatus(derived.status),
    });

    return safeResponse({
      status: derived.status,
      title: titleParts.join(" | "),
      hints: clampHints(hints),
      updated_at: pickUpdatedAt(
        shiftRow?.updated_at || shiftRow?.created_at,
        brief.updated_at || null,
      ),
    });
  } catch {
    // runtime write (best-effort)
    try {
      const supabase = makeSupabase();
      await writeDirectorRuntime(supabase, tenantId, {
        status: "error",
        lastErrorMsg: "SUMMARY_FAILED",
        lastKind: "staff_summary",
      });
    } catch {
      // ignore
    }

    // SaaS-ready: risposta pulita, orientata all’utente finale
    return safeResponse({
      status: "warn",
      title: "Director 2030",
      hints: ["Sintesi non disponibile in questo momento. Riprova tra poco."],
      updated_at: isoNow(),
    });
  }
}
