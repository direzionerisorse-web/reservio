import { NextRequest, NextResponse } from "next/server";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

type AdminClient = SupabaseClient;
type JsonRecord = Record<string, unknown>;
type SectionStatusValue = "ok" | "issue" | "partial" | "";

type StructuredSectionKey =
  | "temperature"
  | "cleaning"
  | "contamination"
  | "labeling"
  | "storage";

type StructuredSectionState = {
  status: SectionStatusValue;
  note: string;
};

type StructuredSectionsState = Record<
  StructuredSectionKey,
  StructuredSectionState
>;

const STRUCTURED_REPLY_START = "[WEPAX_HACCP_REPLY_V1]";
const STRUCTURED_REPLY_END = "[/WEPAX_HACCP_REPLY_V1]";

function mustEnv(name: string) {
  const v = process.env[name];
  return v && String(v).trim() ? String(v).trim() : null;
}

function getSupabaseUrl() {
  return (
    mustEnv("SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_PROJECT_URL")
  );
}

function getServiceRoleKey() {
  return mustEnv("SUPABASE_SERVICE_ROLE_KEY");
}

function safeStr(v: unknown, max = 400) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function asNonEmptyString(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : null;
}

function safeBool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  const s = String(v ?? "")
    .trim()
    .toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "y" || s === "on";
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function normalizeMeta(v: unknown): Record<string, unknown> {
  return isPlainObject(v) ? v : {};
}

function isExpired(iso: string | null) {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  return ms < Date.now();
}

function isoDateOnly(value: string) {
  return value.slice(0, 10);
}

function normalizeSectionStatus(value: unknown): SectionStatusValue {
  if (value === "ok" || value === "issue" || value === "partial") {
    return value;
  }
  return "";
}

function createEmptyStructuredSections(): StructuredSectionsState {
  return {
    temperature: { status: "", note: "" },
    cleaning: { status: "", note: "" },
    contamination: { status: "", note: "" },
    labeling: { status: "", note: "" },
    storage: { status: "", note: "" },
  };
}

function normalizeStructuredSectionsInput(
  value: unknown,
): StructuredSectionsState | null {
  if (!isPlainObject(value)) return null;

  const next = createEmptyStructuredSections();

  for (const key of Object.keys(next) as StructuredSectionKey[]) {
    const raw = value[key];
    if (!isPlainObject(raw)) continue;

    next[key] = {
      status: normalizeSectionStatus(raw.status),
      note: safeStr(raw.note, 2000),
    };
  }

  return next;
}

function hasStructuredSectionsInput(sections: StructuredSectionsState) {
  return (Object.keys(sections) as StructuredSectionKey[]).some((key) => {
    return !!sections[key].status || !!sections[key].note.trim();
  });
}

function parseStructuredReplyNotes(
  rawNotes?: string | null,
): {
  sections: StructuredSectionsState;
  finalNote: string;
} | null {
  const text = safeStr(rawNotes, 12000);
  if (!text) return null;

  const startIndex = text.indexOf(STRUCTURED_REPLY_START);
  const endIndex = text.indexOf(STRUCTURED_REPLY_END);

  if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
    return null;
  }

  const jsonText = text
    .slice(startIndex + STRUCTURED_REPLY_START.length, endIndex)
    .trim();

  if (!jsonText) return null;

  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (!isPlainObject(parsed)) return null;

    return {
      sections:
        normalizeStructuredSectionsInput(parsed) ?? createEmptyStructuredSections(),
      finalNote: safeStr(parsed.final_note, 4000),
    };
  } catch {
    return null;
  }
}

function deliveryAudience(meta: Record<string, unknown>, departmentName?: string | null) {
  const candidateKeys = [
    "department_name",
    "dept_name",
    "department",
    "section",
    "recipient_name",
    "recipient_label",
    "staff_name",
    "target_name",
  ];

  for (const key of candidateKeys) {
    const val = asNonEmptyString(meta[key]);
    if (val) return val;
  }

  const dispatch = normalizeMeta(meta.dispatch);
  for (const key of ["department_name", "recipient_name", "label", "title"]) {
    const val = asNonEmptyString(dispatch[key]);
    if (val) return val;
  }

  return departmentName || null;
}

type HaccpReplyPayload = {
  sender_name?: unknown;
  notes?: unknown;
  summary?: unknown;
  outcome?: unknown;
  followup_requested?: unknown;
  followup_note?: unknown;
  override_requested?: unknown;
  structured_sections?: unknown;
};

function haccpTitle(meta: Record<string, unknown>) {
  const dispatch = normalizeMeta(meta.dispatch);

  return (
    asNonEmptyString(dispatch.haccp_scope_label) ||
    asNonEmptyString(dispatch.title) ||
    asNonEmptyString(dispatch.type_label) ||
    "Controllo HACCP reparto"
  );
}

function haccpMessage(meta: Record<string, unknown>) {
  const dispatch = normalizeMeta(meta.dispatch);

  return (
    asNonEmptyString(dispatch.notes_for_department) ||
    asNonEmptyString(dispatch.message) ||
    "Compila qui sotto l’esito del controllo HACCP richiesto per il reparto."
  );
}

function normalizeOutcome(v: unknown): "ok" | "issue" | "partial" | null {
  const s = String(v ?? "")
    .trim()
    .toLowerCase();

  if (s === "ok") return "ok";
  if (s === "issue") return "issue";
  if (s === "partial") return "partial";
  return null;
}

async function enqueueMemoryJob(args: {
  admin: AdminClient;
  restaurantId: string;
  sourceRef: string;
}) {
  const payload = {
    restaurant_id: args.restaurantId,
    source_type: "haccp.dispatch",
    source_ref: args.sourceRef,
    status: "queued",
  };

  const { data, error } = await args.admin
    .from("ops_memory_jobs")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    throw new Error(`memory_job_enqueue_failed: ${error.message}`);
  }

  const jobId = asNonEmptyString(data?.id);
  if (!jobId) {
    throw new Error("memory_job_enqueue_failed: missing_job_id");
  }

  return jobId;
}

function buildDispatchOpenedTitle(params: {
  departmentName: string | null;
  scopeLabel: string | null;
}) {
  const departmentName = (params.departmentName || "Reparto").trim();
  const scopeLabel = (params.scopeLabel || "Controllo HACCP").trim();
  return `${scopeLabel} aperto da ${departmentName}`;
}

function buildDispatchSubmittedTitle(params: {
  departmentName: string | null;
  senderName: string | null;
  scopeLabel: string | null;
}) {
  const departmentName = (params.departmentName || "Reparto").trim();
  const senderName = (params.senderName || "").trim();
  const scopeLabel = (params.scopeLabel || "Controllo HACCP").trim();

  if (senderName) {
    return `${scopeLabel} compilato da ${departmentName} - ${senderName}`;
  }

  return `${scopeLabel} compilato da ${departmentName}`;
}

function buildDispatchOpenedDetails(params: {
  departmentName: string | null;
  deliveryId: string;
  openedAt: string;
  serviceDate: string | null;
  scope: string | null;
  scopeLabel: string | null;
  dispatchUrl: string | null;
}) {
  const lines = [
    `Reparto: ${params.departmentName || "—"}`,
    `Data lavoro: ${params.serviceDate || "—"}`,
    `Tipo controllo: ${params.scopeLabel || params.scope || "Controllo HACCP"}`,
    `Aperto il: ${params.openedAt}`,
    `Link: ${params.dispatchUrl || "—"}`,
    `Delivery ID: ${params.deliveryId}`,
  ];

  return lines.join("\n");
}

function buildDispatchSubmittedDetails(params: {
  departmentName: string | null;
  deliveryId: string;
  submittedAt: string;
  serviceDate: string | null;
  scope: string | null;
  scopeLabel: string | null;
  senderName: string | null;
  summary: string | null;
  notes: string | null;
  outcome: string | null;
  followupRequested: boolean;
  followupNote: string | null;
  overrideRequested: boolean;
  dispatchUrl: string | null;
}) {
  const lines = [
    `Reparto: ${params.departmentName || "—"}`,
    `Data lavoro: ${params.serviceDate || "—"}`,
    `Tipo controllo: ${params.scopeLabel || params.scope || "Controllo HACCP"}`,
    `Compilato il: ${params.submittedAt}`,
    `Compilatore: ${params.senderName || "—"}`,
    `Esito: ${params.outcome || "—"}`,
    `Riassunto: ${params.summary || "—"}`,
    `Note: ${params.notes || "—"}`,
    `Follow-up richiesto: ${params.followupRequested ? "Sì" : "No"}`,
    `Nota follow-up: ${params.followupNote || "—"}`,
    `Override richiesto: ${params.overrideRequested ? "Sì" : "No"}`,
    `Link: ${params.dispatchUrl || "—"}`,
    `Delivery ID: ${params.deliveryId}`,
  ];

  return lines.join("\n");
}

async function writeDispatchOpenedMemory(args: {
  admin: AdminClient;
  restaurantId: string;
  deliveryId: string;
  departmentName: string | null;
  serviceDate: string | null;
  scope: string | null;
  scopeLabel: string | null;
  openedAt: string;
  dispatchUrl: string | null;
}) {
  const sourceJobId = await enqueueMemoryJob({
    admin: args.admin,
    restaurantId: args.restaurantId,
    sourceRef: `ops_haccp_deliveries:${args.deliveryId}:opened`,
  });

  const { error } = await args.admin.from("ops_memory_items").insert({
    restaurant_id: args.restaurantId,
    service_date: args.serviceDate || isoDateOnly(args.openedAt),
    category: "operations",
    kind: "haccp_dispatch_opened",
    title: buildDispatchOpenedTitle({
      departmentName: args.departmentName,
      scopeLabel: args.scopeLabel,
    }),
    details: buildDispatchOpenedDetails({
      departmentName: args.departmentName,
      deliveryId: args.deliveryId,
      openedAt: args.openedAt,
      serviceDate: args.serviceDate,
      scope: args.scope,
      scopeLabel: args.scopeLabel,
      dispatchUrl: args.dispatchUrl,
    }),
    source_job_id: sourceJobId,
  });

  if (error) {
    throw new Error(`memory_item_insert_failed: ${error.message}`);
  }
}

async function writeDispatchSubmittedMemory(args: {
  admin: AdminClient;
  restaurantId: string;
  deliveryId: string;
  departmentName: string | null;
  serviceDate: string | null;
  scope: string | null;
  scopeLabel: string | null;
  submittedAt: string;
  senderName: string | null;
  summary: string | null;
  notes: string | null;
  outcome: string | null;
  followupRequested: boolean;
  followupNote: string | null;
  overrideRequested: boolean;
  dispatchUrl: string | null;
}) {
  const sourceJobId = await enqueueMemoryJob({
    admin: args.admin,
    restaurantId: args.restaurantId,
    sourceRef: `ops_haccp_deliveries:${args.deliveryId}:submitted`,
  });

  const { error } = await args.admin.from("ops_memory_items").insert({
    restaurant_id: args.restaurantId,
    service_date: args.serviceDate || isoDateOnly(args.submittedAt),
    category: "operations",
    kind: "haccp_dispatch_submitted",
    title: buildDispatchSubmittedTitle({
      departmentName: args.departmentName,
      senderName: args.senderName,
      scopeLabel: args.scopeLabel,
    }),
    details: buildDispatchSubmittedDetails({
      departmentName: args.departmentName,
      deliveryId: args.deliveryId,
      submittedAt: args.submittedAt,
      serviceDate: args.serviceDate,
      scope: args.scope,
      scopeLabel: args.scopeLabel,
      senderName: args.senderName,
      summary: args.summary,
      notes: args.notes,
      outcome: args.outcome,
      followupRequested: args.followupRequested,
      followupNote: args.followupNote,
      overrideRequested: args.overrideRequested,
      dispatchUrl: args.dispatchUrl,
    }),
    source_job_id: sourceJobId,
  });

  if (error) {
    throw new Error(`memory_item_insert_failed: ${error.message}`);
  }
}

function makePublicResponse(params: {
  delivery: unknown;
  departmentName?: string | null;
}) {
  const delivery = isPlainObject(params.delivery) ? params.delivery : {};
  const meta = normalizeMeta(delivery.meta);
  const dispatch = normalizeMeta(meta.dispatch);
  const haccp = normalizeMeta(meta.haccp);

  return {
    ok: true,
    haccp: {
      id: asNonEmptyString(delivery.id),
      title: haccpTitle(meta),
      message: haccpMessage(meta),
      department_name:
        asNonEmptyString(dispatch.department_name) || params.departmentName || null,
      recipient_name: asNonEmptyString(dispatch.recipient_name),
      expiry_hours:
        typeof dispatch.expiry_hours === "number" ? dispatch.expiry_hours : null,
      service_date:
        asNonEmptyString(dispatch.service_date) || asNonEmptyString(haccp.service_date),
      haccp_scope:
        asNonEmptyString(dispatch.haccp_scope) || asNonEmptyString(haccp.kind),
      haccp_scope_label:
        asNonEmptyString(dispatch.haccp_scope_label) ||
        asNonEmptyString(haccp.scope_label) ||
        "Controllo HACCP",
      checklist_code: asNonEmptyString(haccp.checklist_code),
      checklist_run_id: asNonEmptyString(haccp.checklist_run_id),
      asset_id: asNonEmptyString(haccp.asset_id),
      notes_for_department: asNonEmptyString(dispatch.notes_for_department),
      followup_requested: safeBool(dispatch.followup_requested),
      override_requested: safeBool(dispatch.override_requested),
    },
    delivery: {
      id: asNonEmptyString(delivery.id),
      status: asNonEmptyString(delivery.status) || "draft",
      phone: asNonEmptyString(delivery.phone),
      opened_at: asNonEmptyString(delivery.opened_at),
      sent_at: asNonEmptyString(delivery.sent_at),
      submitted_at: asNonEmptyString(delivery.submitted_at),
      dispatch_token_expires_at: asNonEmptyString(delivery.dispatch_token_expires_at),
      audience_label: deliveryAudience(meta, params.departmentName),
      meta,
    },
  };
}

async function loadDelivery(
  admin: AdminClient,
  dispatchToken: string,
): Promise<
  | {
      ok: true;
      delivery: JsonRecord;
      departmentName: string | null;
    }
  | {
      ok: false;
      response: NextResponse;
    }
> {
  const { data, error: deliveryErr } = await admin
    .from("ops_haccp_deliveries")
    .select(
      "id,restaurant_id,department_id,phone,status,opened_at,sent_at,submitted_at,meta,dispatch_token_expires_at",
    )
    .eq("dispatch_token", dispatchToken)
    .maybeSingle();

  const delivery = isPlainObject(data) ? data : null;

  if (deliveryErr) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Errore lettura link HACCP reparto." },
        { status: 500 },
      ),
    };
  }

  if (!delivery || !delivery.restaurant_id || !delivery.department_id) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 404 },
      ),
    };
  }

  const expiresAt = asNonEmptyString(delivery.dispatch_token_expires_at);
  if (isExpired(expiresAt)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 410 },
      ),
    };
  }

  const { data: departmentData, error: departmentErr } = await admin
    .from("ops_departments")
    .select("id,name,restaurant_id,is_active")
    .eq("id", String(delivery.department_id))
    .eq("restaurant_id", String(delivery.restaurant_id))
    .maybeSingle();

  if (departmentErr) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Errore lettura reparto." },
        { status: 500 },
      ),
    };
  }

  if (!departmentData) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Reparto non disponibile." },
        { status: 404 },
      ),
    };
  }

  if (departmentData.is_active === false) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Il reparto non è attivo." },
        { status: 410 },
      ),
    };
  }

  return {
    ok: true,
    delivery,
    departmentName: asNonEmptyString(departmentData.name),
  };
}

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await ctx.params;
    const dispatchToken = safeStr(token, 200);

    if (!dispatchToken || dispatchToken.length < 16) {
      return NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 404 },
      );
    }

    const url = getSupabaseUrl();
    const serviceKey = getServiceRoleKey();

    if (!url || !serviceKey) {
      return NextResponse.json(
        { ok: false, error: "Configurazione server incompleta." },
        { status: 500 },
      );
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-public-haccp-dispatch" } },
    });

    const loaded = await loadDelivery(admin, dispatchToken);
    if (!loaded.ok) return loaded.response;

    const { delivery, departmentName } = loaded;

    const currentStatus = safeStr(delivery.status, 40) || "draft";
    const currentOpenedAt = asNonEmptyString(delivery.opened_at);

    if (!currentOpenedAt || currentStatus === "draft") {
      const patch: Record<string, unknown> = {};
      if (!currentOpenedAt) patch.opened_at = new Date().toISOString();
      if (currentStatus === "draft") patch.status = "opened";

      if (Object.keys(patch).length > 0) {
        const { error: updateErr } = await admin
          .from("ops_haccp_deliveries")
          .update(patch)
          .eq("id", String(delivery.id));

        if (updateErr) {
          return NextResponse.json(
            { ok: false, error: "Errore aggiornamento apertura link HACCP." },
            { status: 500 },
          );
        }

        try {
          const meta = normalizeMeta(delivery.meta);
          const dispatch = normalizeMeta(meta.dispatch);
          const haccp = normalizeMeta(meta.haccp);

          await writeDispatchOpenedMemory({
            admin,
            restaurantId: String(delivery.restaurant_id),
            deliveryId: String(delivery.id),
            departmentName,
            serviceDate:
              asNonEmptyString(dispatch.service_date) || asNonEmptyString(haccp.service_date),
            scope: asNonEmptyString(dispatch.haccp_scope) || asNonEmptyString(haccp.kind),
            scopeLabel:
              asNonEmptyString(dispatch.haccp_scope_label) ||
              asNonEmptyString(haccp.scope_label) ||
              haccpTitle(meta),
            openedAt: asNonEmptyString(patch.opened_at) || new Date().toISOString(),
            dispatchUrl: asNonEmptyString(dispatch.url),
          });
        } catch (memoryError) {
          console.error("[haccp-dispatch/get] memory write failed", memoryError);
        }
      }

      const refreshed = {
        ...delivery,
        ...patch,
      };

      return NextResponse.json(
        makePublicResponse({ delivery: refreshed, departmentName }),
      );
    }

    return NextResponse.json(makePublicResponse({ delivery, departmentName }));
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await ctx.params;
    const dispatchToken = safeStr(token, 200);

    if (!dispatchToken || dispatchToken.length < 16) {
      return NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 404 },
      );
    }

    const url = getSupabaseUrl();
    const serviceKey = getServiceRoleKey();

    if (!url || !serviceKey) {
      return NextResponse.json(
        { ok: false, error: "Configurazione server incompleta." },
        { status: 500 },
      );
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-public-haccp-dispatch" } },
    });

    const loaded = await loadDelivery(admin, dispatchToken);
    if (!loaded.ok) return loaded.response;

    const { delivery, departmentName } = loaded;

    const bodyRaw = (await req.json().catch(() => null)) as unknown;
    const body =
      bodyRaw && isPlainObject(bodyRaw) ? (bodyRaw as HaccpReplyPayload) : null;

    const senderName = safeStr(body?.sender_name, 120);
    const rawNotes = safeStr(body?.notes, 12000);
    const summary = safeStr(body?.summary, 500);
    const outcome = normalizeOutcome(body?.outcome);
    const followupRequested = safeBool(body?.followup_requested);
    const followupNote = safeStr(body?.followup_note, 1000);
    const overrideRequested = safeBool(body?.override_requested);

    const directStructuredSections = normalizeStructuredSectionsInput(
      body?.structured_sections,
    );

    const legacyStructuredReply = parseStructuredReplyNotes(rawNotes);

    const structuredSections =
      directStructuredSections ||
      legacyStructuredReply?.sections ||
      createEmptyStructuredSections();

    const finalNotes =
      legacyStructuredReply?.finalNote || rawNotes || "";

    if (
      !senderName &&
      !finalNotes &&
      !summary &&
      !outcome &&
      !followupRequested &&
      !followupNote &&
      !overrideRequested &&
      !hasStructuredSectionsInput(structuredSections)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Inserisci almeno un nome, una nota, un esito o un’indicazione operativa.",
        },
        { status: 400 },
      );
    }

    const currentMeta = normalizeMeta(delivery.meta);
    const nowIso = new Date().toISOString();

    const nextMeta = {
      ...currentMeta,
      reply: {
        submitted_at: nowIso,
        sender_name: senderName || null,
        notes: finalNotes || null,
        summary: summary || null,
        outcome: outcome || null,
        followup_requested: followupRequested,
        followup_note: followupNote || null,
        override_requested: overrideRequested,
        structured_sections: structuredSections,
        source: "haccp_public_dispatch",
      },
    };

    const patch = {
      status: "submitted",
      submitted_at: nowIso,
      meta: nextMeta,
    };

    const { error: updateErr } = await admin
      .from("ops_haccp_deliveries")
      .update(patch)
      .eq("id", String(delivery.id));

    if (updateErr) {
      return NextResponse.json(
        { ok: false, error: "Errore salvataggio risposta reparto HACCP." },
        { status: 500 },
      );
    }

    try {
      const dispatch = normalizeMeta(currentMeta.dispatch);
      const haccp = normalizeMeta(currentMeta.haccp);

      await writeDispatchSubmittedMemory({
        admin,
        restaurantId: String(delivery.restaurant_id),
        deliveryId: String(delivery.id),
        departmentName,
        serviceDate:
          asNonEmptyString(dispatch.service_date) || asNonEmptyString(haccp.service_date),
        scope: asNonEmptyString(dispatch.haccp_scope) || asNonEmptyString(haccp.kind),
        scopeLabel:
          asNonEmptyString(dispatch.haccp_scope_label) ||
          asNonEmptyString(haccp.scope_label) ||
          haccpTitle(currentMeta),
        submittedAt: nowIso,
        senderName: senderName || null,
        summary: summary || null,
        notes: finalNotes || null,
        outcome: outcome || null,
        followupRequested,
        followupNote: followupNote || null,
        overrideRequested,
        dispatchUrl: asNonEmptyString(dispatch.url),
      });
    } catch (memoryError) {
      console.error("[haccp-dispatch/post] memory write failed", memoryError);
    }

    const refreshed = {
      ...delivery,
      ...patch,
    };

    const response = makePublicResponse({
      delivery: refreshed,
      departmentName,
    });

    return NextResponse.json({
      ...response,
      saved: true,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}