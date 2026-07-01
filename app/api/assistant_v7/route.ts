// app/api/assistant_v7/route.ts
import { NextRequest, NextResponse } from "next/server";
import { runAssistantOperatorV7 } from "./4_operations";
import { buildAdvisorUltraSnapshot } from "@/lib/advisorUltra";
import { setConversationContext, safeLogInteraction } from "./1_core";
import { createHash } from "crypto";
import { buildNoraCorrectionCapture } from "./assistant_nora_correction_capture";
import {
  buildNoraCorrectionCaptureConfirmationLine,
  writeNoraCorrectionCaptureMemorySoft,
} from "./assistant_persistent_operational_memory_write";

const ADMIN_DASH_CANONICAL = "/admin/admin-dashboard";
const ADMIN_DASH_LEGACY = "/admin-dashboard";

type AssistantUiContext = {
  pathname: string;
  pageKey: string;
  moduleKey: string;
  source:
    | "widget"
    | "docs"
    | "sidebar"
    | "cockpit"
    | "mobile_nora"
    | "unknown";
  inputMode: "text" | "voice";
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

function canonicalizeAdminDashboardPath(to: string) {
  const t = (to || "").trim();
  if (!t) return t;

  if (t === ADMIN_DASH_LEGACY) return ADMIN_DASH_CANONICAL;
  if (t.startsWith(ADMIN_DASH_LEGACY + "/")) {
    return ADMIN_DASH_CANONICAL + t.slice(ADMIN_DASH_LEGACY.length);
  }

  return t;
}

function canonicalizeAssistantPath(to: string) {
  const t = canonicalizeAdminDashboardPath((to || "").trim());
  if (!t) return t;

  const lower = t.toLowerCase();

  if (
    lower === "/admin/piantina_tavoli" ||
    lower === "/admin/floor-plan" ||
    lower === "/admin/floorplan" ||
    lower === "/admin/tables"
  ) {
    return "/admin/tables/advanced-page";
  }

  return t;
}

function mapLogicalTargetToPath(target?: string): string | null {
  if (!target) return null;
  const t = target.toLowerCase().trim();

  switch (t) {
    case "dashboard":
    case "oggi":
    case "home":
      return ADMIN_DASH_CANONICAL;

    case "cockpit_live":
    case "centro_controllo":
    case "centro di controllo":
    case "centro controllo":
      return "/admin/cockpit-live";

    case "director":
    case "direttore":
      return "/admin/director";

    case "service_start":
    case "inizio_servizio":
    case "inizio servizio":
      return "/admin/service/start";

    case "service_end":
    case "fine_servizio":
    case "fine servizio":
      return "/admin/service/end";

    case "service_orders":
    case "ordini_servizio":
    case "ordini di servizio":
      return "/admin/service-orders";

    case "staff_service_orders":
    case "ordini_reparti":
      return "/admin/staff/service-orders";

    case "ops_briefing":
    case "briefing":
      return "/admin/ops/briefing";

    case "ops_debrief":
    case "debrief":
      return "/admin/ops/debrief";

    case "new_reservation":
    case "new-booking":
    case "prenotazione":
      return "/admin/reservations/manage";

    case "calendar":
    case "calendario":
      return "/admin/calendar";

    case "reservations_general":
    case "prenotazioni_generale":
    case "reservation_archive":
      return "/admin/reservations";

    case "reservations":
    case "prenotazioni":
      return "/admin/prenotazioni";

    case "waiting_list":
      return "/admin/prenotazioni";

    case "checkin":
    case "reception":
      return "/admin/checkin";

    case "tables":
    case "tavoli":
    case "floor":
    case "gestione_tavoli":
      return "/admin/tables/advanced-page";

    case "areas":
    case "aree":
      return "/admin/areas";

    case "menu":
    case "menu_locale":
    case "menu del locale":
      return "/admin/menu";

    case "menu_items":
    case "archivio_piatti":
    case "archivio piatti":
      return "/admin/menu/items";

    case "reorders":
    case "riordini":
      return "/admin/reorders";

    case "customers":
    case "clienti":
      return "/admin/customers";

    case "staff_hub":
    case "staff hub":
      return "/admin/staff/hub";

    case "staff":
    case "squadra":
      return "/admin/staff";

    case "staff_schedule":
    case "turni":
      return "/admin/staff/schedule";

    case "ops_audio":
    case "audio_ai":
    case "audio ai":
      return "/admin/ops-audio";

    case "events":
    case "eventi":
    case "preventivi":
      return "/admin/events";

    case "docs":
    case "manuale":
      return "/admin/docs";

    case "knowledge":
    case "knowledge_page":
    case "conoscenza":
    case "conoscenza_locale":
    case "conoscenza del locale":
    case "memoria":
    case "memoria_nora":
    case "memoria nora":
      return "/admin/knowledge";

    case "haccp":
      return "/admin/haccp";

    case "analytics":
    case "analisi":
      return "/admin/analytics";

    case "ai_analytics":
    case "ai":
      return "/admin/ai-analytics";

    case "settings":
    case "setup":
    case "impostazioni":
      return "/admin/settings";

    default: {
      if (t.startsWith("/")) return canonicalizeAssistantPath(t);
      return null;
    }
  }
}

function safeText(v: any, max = 200) {
  return String(v ?? "").trim().slice(0, Math.max(0, max));
}

function deriveModuleKeyFromPath(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim().toLowerCase();

  if (!p) return "unknown";
  if (
    p === "/admin" ||
    p === ADMIN_DASH_CANONICAL ||
    p === ADMIN_DASH_LEGACY
  ) {
    return "dashboard";
  }
  if (p.includes("/haccp")) return "haccp";
  if (p.includes("/service/start")) return "service_start";
  if (p.includes("/service/end")) return "service_end";
  if (p.includes("/staff/service-orders")) return "staff_service_orders";
  if (p.includes("/service-orders")) return "service_orders";
  if (p.includes("/reorders")) return "reorders";
  if (p.includes("/ops/briefing")) return "ops_briefing";
  if (p.includes("/ops/debrief")) return "ops_debrief";
  if (p.includes("/cockpit-live")) return "cockpit_live";
  if (p.includes("/director")) return "director";
  if (p.includes("/events")) return "events";
  if (p.includes("/tables")) return "tables";
  if (p.includes("/calendar")) return "calendar";
  if (p.includes("/ai-analytics")) return "ai_analytics";
  if (p.includes("/analytics")) return "analytics";
  if (p.includes("/realtime")) return "realtime";
  if (p.includes("/reservations/manage")) return "reservation_form";
  if (p.includes("/reservations")) return "reservations";
  if (p.includes("/prenotazioni")) return "prenotazioni";
  if (p.includes("/knowledge")) return "knowledge";
  if (p.includes("/docs")) return "docs";
  if (p.includes("/staff/hub")) return "staff_hub";
  if (p.includes("/staff/schedule")) return "staff_schedule";
  if (p.includes("/staff")) return "staff";
  if (p.includes("/settings")) return "settings";
  if (p.includes("/checkin")) return "checkin";
  if (p.includes("/areas")) return "areas";
  if (p.includes("/customers")) return "customers";
  if (p.includes("/menu")) return "menu";
  if (p.includes("/ops-audio")) return "ops_audio";

  return "admin";
}

function derivePageKeyFromPath(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim();
  if (!p) return "unknown";
  return (
    p
      .replace(/^\/+/, "")
      .replace(/[^\w/-]+/g, "_")
      .replace(/\//g, "__")
      .slice(0, 120) || "unknown"
  );
}

function sanitizeUiContext(input: any): AssistantUiContext | null {
  const raw = input && typeof input === "object" ? input : null;
  if (!raw) return null;

  const sourceRaw = String(raw.source || "unknown").trim().toLowerCase();
  const source: AssistantUiContext["source"] =
    sourceRaw === "widget" ||
    sourceRaw === "docs" ||
    sourceRaw === "sidebar" ||
    sourceRaw === "cockpit" ||
    sourceRaw === "mobile_nora"
      ? sourceRaw
      : "unknown";

  const inputModeRaw = String(raw.inputMode || "text").trim().toLowerCase();
  const inputMode: AssistantUiContext["inputMode"] =
    inputModeRaw === "voice" ? "voice" : "text";

  const pathname = canonicalizeAssistantPath(safeText(raw.pathname, 220));
  const derivedModuleKey = deriveModuleKeyFromPath(pathname);
  const incomingModuleKey = safeText(raw.moduleKey, 80).toLowerCase();
  const moduleKey =
    !incomingModuleKey ||
    incomingModuleKey === "unknown" ||
    incomingModuleKey === "admin"
      ? derivedModuleKey
      : incomingModuleKey;

  const pageKey =
    safeText(raw.pageKey, 120) || derivePageKeyFromPath(pathname) || "unknown";

  const docIn = raw.doc && typeof raw.doc === "object" ? raw.doc : null;

  return {
    pathname,
    pageKey,
    moduleKey,
    source,
    inputMode,
    doc: docIn
      ? {
          id: docIn.id,
          title: docIn.title ? safeText(docIn.title, 180) : null,
          section: docIn.section ? safeText(docIn.section, 220) : null,
          tags: Array.isArray(docIn.tags)
            ? docIn.tags
                .map((x: any) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 12)
            : null,
          excerpt: docIn.excerpt ? safeText(docIn.excerpt, 1200) : null,
        }
      : undefined,
  };
}

function compactUiContextForLogs(uiContext: AssistantUiContext | null) {
  if (!uiContext) return null;
  return {
    pathname: uiContext.pathname,
    pageKey: uiContext.pageKey,
    moduleKey: uiContext.moduleKey,
    source: uiContext.source,
    inputMode: uiContext.inputMode,
    docTitle: uiContext.doc?.title || null,
    docSection: uiContext.doc?.section || null,
  };
}

async function applyNoraCorrectionCaptureAtRoute(args: {
  answer: string;
  meta?: Record<string, any> | null;
  restaurantId: string;
  sessionId: string;
  userMessage: string;
  uiContext: AssistantUiContext | null;
}) {
  const existingMeta =
    args.meta && typeof args.meta === "object" && !Array.isArray(args.meta)
      ? args.meta
      : {};

  if (existingMeta.noraCorrectionCaptureWriteAttempted === true) {
    return { answer: args.answer, meta: existingMeta };
  }

  const capture = buildNoraCorrectionCapture({
    restaurantId: args.restaurantId,
    userMessage: args.userMessage,
    uiContext: args.uiContext,
  });

  const write = await writeNoraCorrectionCaptureMemorySoft({
    restaurantId: args.restaurantId,
    sessionId: args.sessionId,
    userMessage: args.userMessage,
    capture,
  });

  const confirmationLine = buildNoraCorrectionCaptureConfirmationLine({
    write,
    capture,
  });

  let answer = String(args.answer || "").trim();
  if (
    confirmationLine &&
    !answer.toLowerCase().includes(confirmationLine.toLowerCase())
  ) {
    answer = `${answer}\n\n${confirmationLine}`.trim();
  }

  return {
    answer,
    meta: {
      ...existingMeta,
      noraCorrectionCaptureUsed: capture.shouldUse,
      noraCorrectionCaptureClassification: capture.classification,
      noraCorrectionCaptureDecision: capture.decision,
      noraCorrectionCaptureMemoryKind: capture.memoryKind,
      noraCorrectionCaptureReason: capture.reason,
      noraCorrectionCaptureBlockedRegulated: capture.blockedRegulated,
      noraCorrectionCaptureWriteAttempted: write.attempted,
      noraCorrectionCaptureSaved: write.saved,
      noraCorrectionCaptureWriteSkipped: write.skipped,
      noraCorrectionCaptureWriteReason: write.reason,
      noraCorrectionCaptureDuplicate: write.duplicate,
      noraCorrectionCaptureVerified: write.verified,
      noraCorrectionCaptureVerificationReason: write.verificationReason,
      noraCorrectionCaptureMemoryItemId: write.memoryItemId,
      noraCorrectionCaptureSourceJobId: write.sourceJobId,
      noraCorrectionCaptureDedupKey: write.dedupKey,
      noraCorrectionCaptureVerifiedKind: write.verifiedMemoryKind,
      noraCorrectionCaptureWriteWarning: write.warning,
      noraCorrectionCaptureUserConfirmation: confirmationLine,
    },
  };
}

function normalizeMode(input: any): string {
  const raw = String(input || "chat").trim().toLowerCase();
  if (!raw) return "chat";

  if (raw === "cockpit_decision_cards") return raw;
  if (raw === "advisor") return raw;
  if (raw === "chat") return raw;

  return "chat";
}

function detectAdvisorIntent(
  message: string,
  uiContext?: AssistantUiContext | null,
): boolean {
  const m = message.toLowerCase().trim();
  const moduleKey = String(uiContext?.moduleKey || "").toLowerCase().trim();
  const source = String(uiContext?.source || "").toLowerCase().trim();

  if (!m) return false;

  const docsSensitiveContext =
    moduleKey === "docs" ||
    source === "docs" ||
    m.includes("manuale") ||
    m.includes("guida") ||
    m.includes("documento") ||
    m.includes("questa sezione") ||
    m.includes("questa pagina del manuale");

  if (docsSensitiveContext) return false;

  return (
    m === "oggi" ||
    m === "stato" ||
    m === "stato oggi" ||
    m === "situazione" ||
    m === "situazione oggi" ||
    m === "riepilogo" ||
    m === "riepilogo oggi" ||
    m === "come siamo messi" ||
    m.includes("situazione locale") ||
    m.includes("come va oggi") ||
    m.includes("advisor")
  );
}

// ============================================================================
// G2: SOFT RATE-LIMIT + BACKOFF (anti-spam, fail-safe, no PII)
// ============================================================================

function sha256Hex(s: string) {
  return createHash("sha256").update(String(s || ""), "utf8").digest("hex");
}

function safeShortHash(s: string, len = 12) {
  return sha256Hex(s).slice(0, Math.max(6, Math.min(24, len)));
}

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for") || "";
  const xrip = req.headers.get("x-real-ip") || "";
  const ccip = req.headers.get("cf-connecting-ip") || "";
  const ip =
    (xff.split(",")[0] || "").trim() ||
    xrip.trim() ||
    ccip.trim() ||
    "";
  return ip.slice(0, 120);
}

function pickSessionId(
  req: NextRequest,
  body: any,
  restaurantId?: string | null,
): string {
  const fromBody =
    body?.sessionId ||
    body?.session_id ||
    body?.options?.sessionId ||
    body?.options?.session_id ||
    null;

  const fromHeader =
    req.headers.get("x-session-id") ||
    req.headers.get("x-wepax-session-id") ||
    null;

  const fromCookie =
    req.cookies.get("wepax_session_id")?.value ||
    req.cookies.get("session_id")?.value ||
    null;

  const raw = String(fromBody || fromHeader || fromCookie || "").trim();
  if (raw) return raw.slice(0, 180);

  // Fallback stabile tenant-first:
  // evita sessionId nuovo a ogni messaggio quando il client non lo rimanda ancora.
  const ip = getClientIp(req);
  const ua = (req.headers.get("user-agent") || "").slice(0, 300);
  const rid = String(restaurantId || "").trim() || "no_tenant";

  const fallbackSeed = `rid=${rid}|ip=${ip}|ua=${ua}`;
  return `sess_fallback_${safeShortHash(fallbackSeed, 24)}`;
}

type RateLimitBucket = {
  hits: number[];
  penaltyUntil: number;
  strikes: number;
  lastSeenAt: number;
};

type RateLimitStore = Map<string, RateLimitBucket>;

function getRateLimitStore(): RateLimitStore {
  const g = globalThis as any;
  if (!g.__WEPAX_RATE_LIMIT__) {
    g.__WEPAX_RATE_LIMIT__ = new Map();
  }
  return g.__WEPAX_RATE_LIMIT__ as RateLimitStore;
}

function pruneStore(store: RateLimitStore, now: number) {
  const IDLE_DROP_MS = 30 * 60_000;
  if (store.size < 200) return;
  for (const [k, v] of store.entries()) {
    if (!v || now - (v.lastSeenAt || 0) > IDLE_DROP_MS) {
      store.delete(k);
    }
  }
}

function computeLimitProfile(mode: string) {
  const m = String(mode || "chat").toLowerCase();
  if (m === "advisor") {
    return { windowMs: 60_000, maxHits: 30, burstWindowMs: 10_000, maxBurst: 8 };
  }
  if (m === "cockpit_decision_cards") {
    return { windowMs: 60_000, maxHits: 10, burstWindowMs: 10_000, maxBurst: 3 };
  }
  return { windowMs: 60_000, maxHits: 12, burstWindowMs: 10_000, maxBurst: 4 };
}

function rateLimitCheck(args: {
  restaurantId: string;
  mode: string;
  req: NextRequest;
  userKeyHint?: string | null;
}) {
  const now = Date.now();
  const store = getRateLimitStore();
  pruneStore(store, now);

  const ua = (args.req.headers.get("user-agent") || "").slice(0, 300);
  const ip = getClientIp(args.req);

  const hinted = String(args.userKeyHint || "").trim();
  const rawKeyMaterial = hinted
    ? `rid=${args.restaurantId}|mode=${args.mode}|user=${hinted}`
    : `rid=${args.restaurantId}|mode=${args.mode}|ip=${ip}|ua=${ua}`;

  const key = safeShortHash(rawKeyMaterial, 20);

  const { windowMs, maxHits, burstWindowMs, maxBurst } = computeLimitProfile(args.mode);

  const b: RateLimitBucket =
    store.get(key) || ({ hits: [], penaltyUntil: 0, strikes: 0, lastSeenAt: now } as RateLimitBucket);

  b.lastSeenAt = now;

  if (b.penaltyUntil && b.penaltyUntil > now) {
    const retryAfterMs = Math.max(250, b.penaltyUntil - now);
    store.set(key, b);
    return {
      allowed: false as const,
      key,
      retryAfterMs,
      retryAfterSec: Math.max(1, Math.ceil(retryAfterMs / 1000)),
      reason: "penalty" as const,
    };
  }

  b.hits = (b.hits || []).filter((t) => now - t <= windowMs);

  const recent = b.hits.filter((t) => now - t <= burstWindowMs);
  const burstViolation = recent.length >= maxBurst;
  const windowViolation = b.hits.length >= maxHits;

  if (burstViolation || windowViolation) {
    b.strikes = Math.min(10, (b.strikes || 0) + 1);

    const steps = [5_000, 15_000, 60_000, 180_000, 300_000];
    const penalty = steps[Math.min(steps.length - 1, b.strikes - 1)] || 60_000;

    b.penaltyUntil = now + penalty;
    store.set(key, b);

    return {
      allowed: false as const,
      key,
      retryAfterMs: penalty,
      retryAfterSec: Math.max(1, Math.ceil(penalty / 1000)),
      reason: burstViolation ? ("burst" as const) : ("window" as const),
    };
  }

  b.hits.push(now);
  store.set(key, b);

  return { allowed: true as const, key };
}

function rateLimitedResponse(args: { retryAfterSec: number; retryAfterMs: number }) {
  return NextResponse.json(
    {
      ok: false,
      error_code: "RATE_LIMITED",
      message: "Troppe richieste ravvicinate. Riprova tra poco.",
      retry_after_ms: args.retryAfterMs,
    },
    {
      status: 429,
      headers: { "Retry-After": String(Math.max(1, args.retryAfterSec)) },
    },
  );
}

// ============================================================================
// HANDLER PRINCIPALE
// ============================================================================

export async function POST(req: NextRequest) {
  const t0 = Date.now();

  let restaurantId: string | null = null;
  let sessionId: string | null = null;
  let userMessage = "";
  let mode = "chat";
  let uiContext: AssistantUiContext | null = null;

  try {
    const body: any = await req.json().catch(() => ({}));

    userMessage = String(body?.message || "").trim();
    mode = normalizeMode(body?.mode);
    const options: any = body?.options || {};
    uiContext = sanitizeUiContext(body?.context);

    restaurantId =
      body?.restaurantId ||
      body?.tenantId ||
      options?.restaurantId ||
      options?.tenantId ||
      req.headers.get("x-restaurant-id") ||
      req.headers.get("x-tenant-id") ||
      null;

    restaurantId = safeText(restaurantId, 120) || null;

    if (!restaurantId) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "restaurantId mancante (tenant obbligatorio). Se stai chiamando assistant_v7 dal client, passa options.restaurantId o header x-restaurant-id.",
        },
        { status: 400 },
      );
    }

    sessionId = pickSessionId(req, body, restaurantId);

    setConversationContext({ restaurant_id: restaurantId, session_id: sessionId });

    body.restaurantId = restaurantId;
    body.tenantId = restaurantId;
    body.sessionId = sessionId;
    body.context = uiContext;
    body.options = {
      ...(options || {}),
      restaurantId,
      tenantId: restaurantId,
      sessionId,
    };

    const autoCreateReservations = body.options.autoCreateReservations ?? true;
    const autoSendWhatsApp = body.options.autoSendWhatsApp ?? false;

    if (!userMessage && mode !== "cockpit_decision_cards") {
      return NextResponse.json({ ok: false, error: "Messaggio mancante" }, { status: 400 });
    }

    const userKeyHint =
      body?.userId ||
      body?.user_id ||
      body?.auth_user_id ||
      body?.authUserId ||
      body?.options?.userId ||
      body?.options?.user_id ||
      req.headers.get("x-user-id") ||
      req.headers.get("x-auth-user-id") ||
      req.headers.get("x-wepax-user-id") ||
      null;

    const rl = rateLimitCheck({
      restaurantId,
      mode,
      req,
      userKeyHint: userKeyHint ? String(userKeyHint).slice(0, 200) : null,
    });

    if (!rl.allowed) {
      void safeLogInteraction(
        userMessage || "(no_message)",
        "RATE_LIMITED",
        {
          mode,
          route: "assistant_v7",
          rate_limited: true,
          rl_reason: rl.reason,
          ui_context: compactUiContextForLogs(uiContext),
        },
        {
          restaurant_id: restaurantId,
          session_id: sessionId,
          latency_ms: Date.now() - t0,
        },
      );

      return rateLimitedResponse({ retryAfterSec: rl.retryAfterSec, retryAfterMs: rl.retryAfterMs });
    }

    if (mode === "cockpit_decision_cards") {
      const { config, snapshot, metrics } = body;

      const analysis = await generateCockpitAnalysisWithGroq({
        restaurantId,
        config,
        snapshot,
        metrics,
      });

      void safeLogInteraction(
        "cockpit_decision_cards",
        analysis,
        {
          mode,
          feature: "cockpit_decision_cards",
          has_metrics: !!metrics,
          has_config: !!config,
          ui_context: compactUiContextForLogs(uiContext),
        },
        {
          restaurant_id: restaurantId,
          session_id: sessionId,
          latency_ms: Date.now() - t0,
        },
      );

      return NextResponse.json(
        {
          ok: true,
          analysis,
          mode: "cockpit_decision_cards",
          navigateTo: null,
          meta: {
            sessionId,
            routeVersion: "v7",
            uiContext: compactUiContextForLogs(uiContext),
          },
        },
        { status: 200 },
      );
    }

    if (detectAdvisorIntent(userMessage, uiContext)) {
      const markdownSnapshot = await buildAdvisorUltraSnapshot({ restaurantId });

      void safeLogInteraction(
        userMessage,
        markdownSnapshot,
        {
          mode: "advisor",
          advisor: true,
          ui_context: compactUiContextForLogs(uiContext),
        },
        {
          restaurant_id: restaurantId,
          session_id: sessionId,
          latency_ms: Date.now() - t0,
        },
      );

      return NextResponse.json(
        {
          ok: true,
          answer: markdownSnapshot,
          action: null,
          navigateTo: null,
          meta: {
            advisor: true,
            sessionId,
            routeVersion: "v7",
            uiContext: compactUiContextForLogs(uiContext),
          },
          brain: { usedLLM: false, parsedIntent: "advisor_today" },
          operations: [],
        },
        { status: 200 },
      );
    }

    const result = await runAssistantOperatorV7(userMessage, {
      autoCreateReservations,
      autoSendWhatsApp,
      restaurantId,
      sessionId,
      uiContext,
      clientThreadState:
        body?.options?.clientThreadState &&
        typeof body.options.clientThreadState === "object"
          ? body.options.clientThreadState
          : null,
    } as any);

    let { reply } = result;
    const { brain, operations } = result;

    const correctionCaptureRouteResult = await applyNoraCorrectionCaptureAtRoute({
      answer: reply.answer,
      meta: reply.meta,
      restaurantId,
      sessionId,
      userMessage,
      uiContext,
    });

    reply = {
      ...reply,
      answer: correctionCaptureRouteResult.answer,
      meta: correctionCaptureRouteResult.meta,
    };

    let safeAction = reply.action;
    let navigateTo: string | null = null;

    if (reply.action?.type === "navigate") {
      const mapped =
        mapLogicalTargetToPath(reply.action.target) ||
        canonicalizeAssistantPath(String(reply.action.target || ""));
      if (mapped) {
        safeAction = {
          ...reply.action,
          target: mapped,
        };
        navigateTo = mapped;
      }
    }

    if (reply.action?.type?.startsWith("open_")) {
      const logical = reply.action.type.replace("open_", "");
      const mapped = mapLogicalTargetToPath(logical);
      if (mapped) {
        safeAction = { type: "navigate", target: mapped };
        navigateTo = mapped;
      }
    }

    if (!navigateTo && reply.action?.type === "navigate") {
      const fallbackTarget = canonicalizeAssistantPath(String(reply.action.target || ""));
      if (fallbackTarget) {
        navigateTo = fallbackTarget;
      }
    }

    if (navigateTo) navigateTo = canonicalizeAssistantPath(navigateTo);

    void safeLogInteraction(
      userMessage,
      reply.answer,
      {
        mode: "chat",
        parsed_intent: brain?.parsedIntent || null,
        used_llm: !!brain?.usedLLM,
        used_rag: !!brain?.ragContext,
        has_action: !!safeAction,
        navigate_to: navigateTo,
        ui_context: compactUiContextForLogs(uiContext),
      },
      {
        restaurant_id: restaurantId,
        session_id: sessionId,
        latency_ms: Date.now() - t0,
      },
    );

    return NextResponse.json(
      {
        ok: true,
        answer: reply.answer,
        action: safeAction,
        navigateTo,
        meta: {
          ...(reply.meta || {}),
          sessionId,
          routeVersion: "v7",
          uiContext: compactUiContextForLogs(uiContext),
        },
        brain: {
          usedLLM: brain.usedLLM,
          parsedIntent: brain.parsedIntent,
          ragChunks: !!brain.ragContext,
        },
        operations,
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("Assistant v7 route error:", err);

    void safeLogInteraction(
      userMessage || "(no_message)",
      err?.message || "Errore interno assistente",
      {
        mode: mode || "unknown",
        route: "assistant_v7",
        crashed: true,
        ui_context: compactUiContextForLogs(uiContext),
      },
      {
        restaurant_id: restaurantId,
        session_id: sessionId,
        latency_ms: Date.now() - t0,
        error: err,
      },
    );

    return NextResponse.json(
      {
        ok: false,
        error: err?.message || "Errore interno assistente",
      },
      { status: 500 },
    );
  }
}

// ============================================================================
// HELPER: Genera analisi COCKPIT con Groq (senza conversazione multi-turn)
// ============================================================================

async function generateCockpitAnalysisWithGroq(opts: {
  restaurantId?: string;
  config?: any;
  snapshot?: any;
  metrics?: any;
}): Promise<string> {
  const GROQ_API_KEY = process.env.GROQ_API_KEY || process.env.NEXT_PUBLIC_GROQ_API_KEY || "";

  if (!GROQ_API_KEY) {
    return fallbackCockpitAnalysis(opts);
  }

  try {
    const prompt = buildCockpitPrompt(opts);

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_CHAT_MODEL || "llama-3.3-70b-versatile",
        temperature: 0.25,
        max_tokens: 1200,
        messages: [
          {
            role: "system",
            content: [
              "Sei un assistant operativo per ristorante.",
              "Analizza i dati COCKPIT forniti e genera decisioni operative sintetiche in markdown.",
              "Regole:",
              "- Priorità: sicurezza servizio > flusso sala > tempi cucina > incassi/conti.",
              "- Ogni punto deve avere: AZIONE + MOTIVO + URGENZA (bassa/media/alta).",
              "- Linguaggio semplice, zero tecnicismi, stile direttore di sala.",
              "Rispondi SOLO in italiano.",
            ].join("\n"),
          },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      console.warn("Groq API error:", res.status);
      return fallbackCockpitAnalysis(opts);
    }

    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content || "";
    return text.trim() || fallbackCockpitAnalysis(opts);
  } catch (err) {
    console.error("generateCockpitAnalysisWithGroq error:", err);
    return fallbackCockpitAnalysis(opts);
  }
}

function buildCockpitPrompt(opts: {
  restaurantId?: string;
  config?: any;
  snapshot?: any;
  metrics?: any;
}): string {
  const { config, snapshot, metrics, restaurantId } = opts;

  const lines: string[] = [
    "=== ANALISI COCKPIT LIVE ===",
    "",
    `RISTORANTE: ${restaurantId || "N/D"}`,
    "",
    "DATI ATTUALI:",
    `- Occupancy: ${metrics?.occupancy ?? 0}%`,
    `- In sala: ${metrics?.inHousePax ?? 0} persone`,
    `- Tempo medio: ${metrics?.avgTime ?? 0} min`,
    `- NO-SHOW count: ${metrics?.noShowArrivalsCount ?? 0}`,
    `- Service Queue CRIT: ${metrics?.serviceQueueCritical ?? 0}`,
    `- POS aperti: ${metrics?.pos?.openTickets ?? 0} conti`,
    `- POS non pagati: ${metrics?.pos?.unpaidTickets ?? 0} conti (€${metrics?.pos?.openAmount ?? 0})`,
    "",
    "CONFIGURAZIONE AI:",
    `- Late grace: ${config?.late_grace_min ?? 15} min`,
    `- No-show threshold: ${config?.no_show_min ?? 30} min`,
    `- Long occupancy: ${config?.long_occ_min ?? 110} min`,
    "",
    "TASK:",
    "Genera 5-7 decisioni operative per il direttore/maître.",
    "Ogni decisione deve essere: **AZIONE** + motivo + urgenza.",
  ];

  void snapshot;

  return lines.join("\n");
}

function fallbackCockpitAnalysis(opts: {
  restaurantId?: string;
  config?: any;
  snapshot?: any;
  metrics?: any;
}): string {
  const { config, metrics } = opts;

  const lines: string[] = [
    "# Quadro live del locale",
    "",
    "## Situazione adesso",
    `- **Occupancy**: ${metrics?.occupancy || 0}%`,
    `- **In sala**: ${metrics?.inHousePax || 0} persone`,
    `- **Tempo medio**: ${metrics?.avgTime || 0} min`,
    "",
  ];

  if ((metrics?.noShowArrivalsCount || 0) > 0) {
    lines.push("## No-show da chiudere");
    lines.push(`- Conteggio: **${metrics.noShowArrivalsCount}**`);
    lines.push("- AZIONE: chiama subito i clienti e valuta rilascio tavoli (urgenza: alta).");
    lines.push("");
  }

  if ((metrics?.serviceQueueCritical || 0) > 0) {
    lines.push("## Sala e cucina sotto pressione");
    lines.push(`- Richieste critiche: **${metrics.serviceQueueCritical}**`);
    lines.push("- AZIONE: assegna un runner e fai check cucina (urgenza: alta).");
    lines.push("");
  }

  if ((metrics?.pos?.unpaidTickets || 0) > 0) {
    lines.push("## Conti ancora aperti");
    lines.push(`- Non pagati: **${metrics.pos.unpaidTickets}** conti`);
    lines.push(`- Importo: **€${metrics.pos.openAmount || 0}**`);
    lines.push("- AZIONE: chiudi i conti più vecchi e verifica pagamenti (urgenza: media).");
    lines.push("");
  }

  if ((metrics?.occupancy || 0) >= 85) {
    lines.push("## Sala piena");
    lines.push(`- Percentuale: **${metrics.occupancy}%**`);
    lines.push("- AZIONE: prepara lista attesa e velocizza seating (urgenza: alta).");
    lines.push("");
  }

  if ((metrics?.avgTime || 0) > (config?.long_occ_min || 110)) {
    lines.push("## Tavoli che stanno girando lenti");
    lines.push(`- Media: **${metrics.avgTime} min** (soglia: ${config?.long_occ_min} min)`);
    lines.push("- AZIONE: check discreto e proposta conto (urgenza: media).");
    lines.push("");
  }

  lines.push("## 4 mosse da fare adesso");
  lines.push("1) Controllo service queue ogni 5 min (urgenza: alta)");
  lines.push("2) Gestione no-show: chiamata immediata (urgenza: alta)");
  lines.push("3) Tavoli lunghi: proposta dolce/caffè + conto (urgenza: media)");
  lines.push("4) Se occupancy >90%: lista attesa e priorità turni (urgenza: alta)");

  return lines.join("\n");
}
