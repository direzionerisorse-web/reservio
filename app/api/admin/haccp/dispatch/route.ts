import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

type JsonRecord = Record<string, unknown>;
type AdminClient = SupabaseClient;
type OpsMemoryJobInsert = Record<string, unknown>;
type OpsMemoryItemInsert = Record<string, unknown>;
type HaccpDispatchScope = "opening_checklist" | "closing_checklist" | "temperature_check" | "generic";
type ChecklistCode = "opening" | "closing";

type DispatchPostBody = {
  departmentId?: unknown;
  staffId?: unknown;
  phone?: unknown;
  dispatchExpiryHours?: unknown;
  serviceDate?: unknown;
  selectedDate?: unknown;
  haccpScope?: unknown;
  haccpScopeLabel?: unknown;
  notesForDepartment?: unknown;
  followupRequested?: unknown;
  overrideRequested?: unknown;
  checklistCode?: unknown;
  checklistRunId?: unknown;
  assetId?: unknown;
};

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function safeStr(value: unknown, max = 500): string {
  const s = typeof value === "string" ? value.trim() : "";
  return s.slice(0, max);
}

function safeBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  const s = String(value ?? "")
    .trim()
    .toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "y" || s === "on";
}

function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function normalizeExpiryHours(value: unknown): number {
  const raw = Number(value);
  if (Number.isFinite(raw) && raw > 0) {
    return Math.min(168, Math.max(1, Math.floor(raw)));
  }
  return 72;
}

function normalizeScope(value: unknown): HaccpDispatchScope {
  const raw = safeStr(value, 80);
  if (
    raw === "opening_checklist" ||
    raw === "closing_checklist" ||
    raw === "temperature_check" ||
    raw === "generic"
  ) {
    return raw;
  }
  return "generic";
}

function normalizeChecklistCode(value: unknown): ChecklistCode | null {
  const raw = safeStr(value, 80);
  if (raw === "opening" || raw === "closing") return raw;
  return null;
}

function normalizeScopeLabel(scope: HaccpDispatchScope, label: unknown): string {
  const raw = safeStr(label, 120);
  if (raw) return raw;

  switch (scope) {
    case "opening_checklist":
      return "Checklist apertura";
    case "closing_checklist":
      return "Checklist chiusura";
    case "temperature_check":
      return "Controllo temperature";
    case "generic":
    default:
      return "Controllo HACCP";
  }
}

function makeDispatchToken(): string {
  return `${randomBytes(12).toString("hex")}${randomBytes(12).toString("hex")}`;
}

function buildDispatchUrl(origin: string, token: string): string {
  return `${origin}/h/${encodeURIComponent(token)}`;
}

function json(status: number, body: JsonRecord) {
  return NextResponse.json(body, { status });
}

function isoDateOnly(value: string): string {
  return value.slice(0, 10);
}

function buildMemoryTitle(params: {
  departmentName: string | null;
  recipientName: string | null;
  scopeLabel: string | null;
}) {
  const departmentName = (params.departmentName || "Reparto").trim();
  const recipientName = (params.recipientName || "").trim();
  const scopeLabel = (params.scopeLabel || "Controllo HACCP").trim();

  if (recipientName) {
    return `${scopeLabel} inviato a ${departmentName} - ${recipientName}`;
  }

  return `${scopeLabel} inviato a ${departmentName}`;
}

function buildMemoryDetails(params: {
  departmentName: string | null;
  recipientName: string | null;
  phone: string | null;
  dispatchUrl: string;
  dispatchTokenExpiresAt: string;
  deliveryId: string;
  actorUserId: string;
  sentAt: string;
  serviceDate: string;
  scope: string | null;
  scopeLabel: string | null;
  notesForDepartment: string | null;
  followupRequested: boolean;
  overrideRequested: boolean;
}) {
  const lines = [
    `Reparto: ${params.departmentName || "—"}`,
    `Destinatario: ${params.recipientName || "—"}`,
    `Telefono: ${params.phone || "—"}`,
    `Data lavoro: ${params.serviceDate || "—"}`,
    `Tipo controllo: ${params.scopeLabel || params.scope || "Controllo HACCP"}`,
    `Follow-up richiesto: ${params.followupRequested ? "Sì" : "No"}`,
    `Override richiesto: ${params.overrideRequested ? "Sì" : "No"}`,
    `Note per il reparto: ${params.notesForDepartment || "—"}`,
    `Inviato il: ${params.sentAt}`,
    `Scadenza link: ${params.dispatchTokenExpiresAt}`,
    `Link: ${params.dispatchUrl}`,
    `Delivery ID: ${params.deliveryId}`,
    `Actor user ID: ${params.actorUserId}`,
  ];

  return lines.join("\n");
}

async function enqueueMemoryJob(args: {
  admin: AdminClient;
  restaurantId: string;
  sourceRef: string;
}) {
  const payload: OpsMemoryJobInsert = {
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

  const jobId = asString(data?.id)?.trim();
  if (!jobId) {
    throw new Error("memory_job_enqueue_failed: missing_job_id");
  }

  return jobId;
}

async function writeHaccpDispatchMemory(args: {
  admin: AdminClient;
  restaurantId: string;
  departmentName: string | null;
  recipientName: string | null;
  phone: string | null;
  dispatchUrl: string;
  dispatchTokenExpiresAt: string;
  deliveryId: string;
  actorUserId: string;
  sentAt: string;
  serviceDate: string;
  scope: string | null;
  scopeLabel: string | null;
  notesForDepartment: string | null;
  followupRequested: boolean;
  overrideRequested: boolean;
}) {
  const {
    admin,
    restaurantId,
    departmentName,
    recipientName,
    phone,
    dispatchUrl,
    dispatchTokenExpiresAt,
    deliveryId,
    actorUserId,
    sentAt,
    serviceDate,
    scope,
    scopeLabel,
    notesForDepartment,
    followupRequested,
    overrideRequested,
  } = args;

  const sourceJobId = await enqueueMemoryJob({
    admin,
    restaurantId,
    sourceRef: `ops_haccp_deliveries:${deliveryId}`,
  });

  const details = buildMemoryDetails({
    departmentName,
    recipientName,
    phone,
    dispatchUrl,
    dispatchTokenExpiresAt,
    deliveryId,
    actorUserId,
    sentAt,
    serviceDate,
    scope,
    scopeLabel,
    notesForDepartment,
    followupRequested,
    overrideRequested,
  });

  const memoryPayload: OpsMemoryItemInsert = {
    restaurant_id: restaurantId,
    service_date: serviceDate || isoDateOnly(sentAt),
    category: "operations",
    kind: "haccp_dispatch_sent",
    title: buildMemoryTitle({
      departmentName,
      recipientName,
      scopeLabel,
    }),
    details,
    source_job_id: sourceJobId,
  };

  const { error: memoryError } = await admin
    .from("ops_memory_items")
    .insert(memoryPayload);

  if (memoryError) {
    throw new Error(`memory_item_insert_failed: ${memoryError.message}`);
  }

  return { sourceJobId };
}

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return json(500, {
      ok: false,
      error: "Configurazione Supabase incompleta.",
    });
  }

  const cookieStore = await cookies();

  const userClient = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(nextCookies) {
        for (const cookie of nextCookies) {
          try {
            cookieStore.set(cookie.name, cookie.value, cookie.options);
          } catch {
            // route handler safe no-op
          }
        }
      },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return json(401, {
      ok: false,
      error: "Sessione non valida.",
    });
  }

  let body: JsonRecord;
  try {
    body = (await req.json()) as JsonRecord;
  } catch {
    return json(400, {
      ok: false,
      error: "Payload non valido.",
    });
  }

  const typedBody = body as DispatchPostBody;

  const departmentId = safeStr(typedBody.departmentId, 120);
  const staffId = safeStr(typedBody.staffId, 120);
  const phone = safeStr(typedBody.phone, 60) || null;
  const dispatchExpiryHours = normalizeExpiryHours(typedBody.dispatchExpiryHours);

  const serviceDateRaw =
    safeStr(typedBody.serviceDate, 20) || safeStr(typedBody.selectedDate, 20);
  const serviceDate = isValidIsoDate(serviceDateRaw) ? serviceDateRaw : "";

  const haccpScope = normalizeScope(typedBody.haccpScope);
  const haccpScopeLabel = normalizeScopeLabel(haccpScope, typedBody.haccpScopeLabel);
  const notesForDepartment = safeStr(typedBody.notesForDepartment, 1000) || null;
  const followupRequested = safeBool(typedBody.followupRequested);
  const overrideRequested = safeBool(typedBody.overrideRequested);
  const checklistCode = normalizeChecklistCode(typedBody.checklistCode);
  const checklistRunId = safeStr(typedBody.checklistRunId, 120) || null;
  const assetId = safeStr(typedBody.assetId, 120) || null;

  if (!departmentId) {
    return json(400, {
      ok: false,
      error: "departmentId obbligatorio.",
    });
  }

  if (!staffId) {
    return json(400, {
      ok: false,
      error: "staffId obbligatorio.",
    });
  }

  if (!serviceDate) {
    return json(400, {
      ok: false,
      error: "serviceDate obbligatoria nel formato YYYY-MM-DD.",
    });
  }

  if (haccpScope === "opening_checklist" && checklistCode !== "opening") {
    return json(400, {
      ok: false,
      error: "Per checklist apertura serve checklistCode=opening.",
    });
  }

  if (haccpScope === "closing_checklist" && checklistCode !== "closing") {
    return json(400, {
      ok: false,
      error: "Per checklist chiusura serve checklistCode=closing.",
    });
  }

  if ((haccpScope === "opening_checklist" || haccpScope === "closing_checklist") && !checklistRunId) {
    return json(400, {
      ok: false,
      error: "checklistRunId obbligatorio per questo tipo di controllo.",
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "wepax-admin-haccp-dispatch" } },
  });

  const departmentsResponse = await (
    admin as unknown as {
      from: (table: string) => {
        select: (columns: string) => {
          eq: (column: string, value: string) => {
            maybeSingle: () => Promise<{
              data: unknown;
              error: { message?: string } | null;
            }>;
          };
        };
      };
    }
  )
    .from("ops_departments")
    .select("id,restaurant_id,name,is_active,haccp_enabled")
    .eq("id", departmentId)
    .maybeSingle();

  if (departmentsResponse.error) {
    return json(500, {
      ok: false,
      error: "Errore nel caricamento reparto.",
      details: departmentsResponse.error.message,
    });
  }

  const departmentRecord =
    departmentsResponse.data &&
    typeof departmentsResponse.data === "object" &&
    !Array.isArray(departmentsResponse.data)
      ? (departmentsResponse.data as Record<string, unknown>)
      : null;

  if (!departmentRecord) {
    return json(404, {
      ok: false,
      error: "Reparto non trovato.",
    });
  }

  const departmentRow = {
    id: asString(departmentRecord.id),
    restaurant_id: asString(departmentRecord.restaurant_id),
    name: asString(departmentRecord.name),
    is_active: asBoolean(departmentRecord.is_active),
    haccp_enabled: asBoolean(departmentRecord.haccp_enabled) ?? true,
  };

  if (!departmentRow.id) {
    return json(404, {
      ok: false,
      error: "Reparto non trovato.",
    });
  }

  if (departmentRow.is_active === false) {
    return json(400, {
      ok: false,
      error: "Il reparto selezionato non è attivo.",
    });
  }

  if (departmentRow.haccp_enabled === false) {
    return json(400, {
      ok: false,
      error: "Il reparto selezionato è escluso dai controlli HACCP.",
    });
  }

  const restaurantId = asString(departmentRow.restaurant_id);
  if (!restaurantId) {
    return json(400, {
      ok: false,
      error: "restaurant_id reparto non valido.",
    });
  }

  const { data: membershipRow, error: membershipError } = await admin
    .from("restaurant_members")
    .select("restaurant_id,auth_user_id")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return json(500, {
      ok: false,
      error: "Errore nella verifica accesso.",
      details: membershipError.message,
    });
  }

  if (!membershipRow) {
    return json(403, {
      ok: false,
      error: "Accesso negato per questo ristorante.",
    });
  }

  const { data: staffRow, error: staffError } = await admin
    .from("staff_people")
    .select("id,restaurant_id,department_id,full_name,phone")
    .eq("id", staffId)
    .maybeSingle();

  if (staffError) {
    return json(500, {
      ok: false,
      error: "Errore nel caricamento persona.",
      details: staffError.message,
    });
  }

  if (!staffRow) {
    return json(404, {
      ok: false,
      error: "Persona non trovata.",
    });
  }

  if (asString(staffRow.restaurant_id) !== restaurantId) {
    return json(400, {
      ok: false,
      error: "La persona selezionata non appartiene a questo ristorante.",
    });
  }

  if (asString(staffRow.department_id) !== departmentId) {
    return json(400, {
      ok: false,
      error: "La persona selezionata non appartiene al reparto scelto.",
    });
  }

  if (checklistRunId) {
    const { data: checklistRunRow, error: checklistRunError } = await admin
      .from("haccp_checklist_runs")
      .select("id,restaurant_id,checklist_id,run_date")
      .eq("id", checklistRunId)
      .maybeSingle();

    if (checklistRunError) {
      return json(500, {
        ok: false,
        error: "Errore nel caricamento run checklist HACCP.",
        details: checklistRunError.message,
      });
    }

    if (!checklistRunRow) {
      return json(404, {
        ok: false,
        error: "Run checklist HACCP non trovato.",
      });
    }

    if (asString(checklistRunRow.restaurant_id) !== restaurantId) {
      return json(400, {
        ok: false,
        error: "Il run checklist non appartiene a questo ristorante.",
      });
    }

    if (asString(checklistRunRow.run_date) !== serviceDate) {
      return json(400, {
        ok: false,
        error: "Il run checklist non appartiene alla data selezionata.",
      });
    }

    if (checklistCode) {
      const { data: checklistRow, error: checklistError } = await admin
        .from("haccp_checklists")
        .select("id,code")
        .eq("id", checklistRunRow.checklist_id)
        .maybeSingle();

      if (checklistError) {
        return json(500, {
          ok: false,
          error: "Errore nel caricamento checklist HACCP.",
          details: checklistError.message,
        });
      }

      if (!checklistRow) {
        return json(404, {
          ok: false,
          error: "Checklist HACCP non trovata.",
        });
      }

      if (asString(checklistRow.code) !== checklistCode) {
        return json(400, {
          ok: false,
          error: "Il run checklist non corrisponde al tipo di controllo selezionato.",
        });
      }
    }
  }

  if (assetId) {
    const { data: assetRow, error: assetError } = await admin
      .from("haccp_assets")
      .select("id,restaurant_id,is_active")
      .eq("id", assetId)
      .maybeSingle();

    if (assetError) {
      return json(500, {
        ok: false,
        error: "Errore nel caricamento asset HACCP.",
        details: assetError.message,
      });
    }

    if (!assetRow) {
      return json(404, {
        ok: false,
        error: "Asset HACCP non trovato.",
      });
    }

    if (asString(assetRow.restaurant_id) !== restaurantId) {
      return json(400, {
        ok: false,
        error: "L'asset selezionato non appartiene a questo ristorante.",
      });
    }

    if (assetRow.is_active === false) {
      return json(400, {
        ok: false,
        error: "L'asset selezionato non è attivo.",
      });
    }
  }

  const dispatchToken = makeDispatchToken();
  const now = new Date();
  const sentAt = now.toISOString();
  const dispatchTokenExpiresAt = new Date(
    now.getTime() + dispatchExpiryHours * 60 * 60 * 1000,
  ).toISOString();

  const requestId = [
    "haccp_dispatch",
    restaurantId,
    departmentId,
    staffId,
    serviceDate,
    haccpScope,
    sentAt,
  ].join("|");

  const origin = req.nextUrl.origin;
  const dispatchUrl = buildDispatchUrl(origin, dispatchToken);

  const departmentName = asString(departmentRow.name);
  const recipientName = asString(staffRow.full_name);
  const resolvedPhone = phone || asString(staffRow.phone);

  const payload = {
    restaurant_id: restaurantId,
    department_id: departmentId,
    staff_id: staffId,
    phone: resolvedPhone,
    status: "sent_manual" as const,
    dispatch_token: dispatchToken,
    dispatch_token_expires_at: dispatchTokenExpiresAt,
    sent_at: sentAt,
    request_id: requestId,
    actor_user_id: user.id,
    meta: {
      dispatch: {
        type: "haccp",
        url: dispatchUrl,
        expiry_hours: dispatchExpiryHours,
        department_name: departmentName,
        recipient_name: recipientName,
        service_date: serviceDate,
        haccp_scope: haccpScope,
        haccp_scope_label: haccpScopeLabel,
        notes_for_department: notesForDepartment,
        followup_requested: followupRequested,
        override_requested: overrideRequested,
      },
      haccp: {
        service_date: serviceDate,
        kind: haccpScope,
        scope_label: haccpScopeLabel,
        checklist_code: checklistCode,
        checklist_run_id: checklistRunId,
        asset_id: assetId,
      },
    },
  };

  const { data: inserted, error: insertError } = await admin
    .from("ops_haccp_deliveries")
    .insert(payload)
    .select(
      "id,restaurant_id,department_id,staff_id,phone,status,dispatch_token,dispatch_token_expires_at,sent_at,meta,created_at,updated_at",
    )
    .single();

  if (insertError) {
    return json(500, {
      ok: false,
      error: "Errore durante la creazione del link HACCP reparto.",
      details: insertError.message,
    });
  }

  let memorySaved = false;
  let memoryWarning: string | null = null;

  try {
    await writeHaccpDispatchMemory({
      admin,
      restaurantId,
      departmentName,
      recipientName,
      phone: resolvedPhone,
      dispatchUrl,
      dispatchTokenExpiresAt,
      deliveryId: inserted.id,
      actorUserId: user.id,
      sentAt,
      serviceDate,
      scope: haccpScope,
      scopeLabel: haccpScopeLabel,
      notesForDepartment,
      followupRequested,
      overrideRequested,
    });
    memorySaved = true;
  } catch (memoryError) {
    console.error("[haccp/dispatch] memory write failed", memoryError);
    memoryWarning =
      memoryError instanceof Error ? memoryError.message : "memory_write_failed";
  }

  return json(200, {
    ok: true,
    delivery: {
      ...inserted,
      dispatch_url: dispatchUrl,
    },
    memory: {
      saved: memorySaved,
      warning: memoryWarning,
    },
  });
}