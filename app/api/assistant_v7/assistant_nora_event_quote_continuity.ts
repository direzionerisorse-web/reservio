import type { AssistantAction } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";

type ClientRecentTurnLike = {
  lastUserMessage?: string;
  lastAssistantLead?: string;
  lastModuleKey?: string;
  lastPageKey?: string;
  currentIntent?: string;
  currentPriority?: string;
  lastMicroGoal?: string;
  lastRecommendedNextStep?: string;
} | null;

type ClientOperationalSnapshotLike = {
  taskKind?: string;
  taskDomain?: string;
  currentStep?: string;
  nextUsefulAction?: string;
  primaryPendingQuestion?: string;
  protectedDomains?: string[];
  constraintLabels?: string[];
  riskLabel?: string;
} | null;

type TenantDepartmentLike = {
  id?: string | null;
  key?: string | null;
  label?: string | null;
  name?: string | null;
} | null;

type TenantAreaLike = {
  id?: string | null;
  key?: string | null;
  label?: string | null;
  name?: string | null;
} | null;

export type NoraEventQuoteContinuityGuard = {
  shouldUse: boolean;
  shouldAnswerLocally: boolean;
  reason: string;
  confidence: "low" | "medium" | "high";
  activeQuoteContext: boolean;
  messageAsksQuoteHelp: boolean;
  builderTarget: string | null;
  promptBlock: string;
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

function compactText(value: unknown, max = 700) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1400)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s/:-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(normalizeText(term)));
}

function recordText(record?: Record<string, unknown> | null) {
  if (!record) return "";

  const values: string[] = [];
  const stack: unknown[] = [record];

  while (stack.length && values.length < 80) {
    const current = stack.shift();
    if (!current) continue;

    if (typeof current === "string" || typeof current === "number") {
      values.push(String(current));
      continue;
    }

    if (Array.isArray(current)) {
      stack.push(...current.slice(0, 12));
      continue;
    }

    if (typeof current === "object") {
      stack.push(...Object.values(current as Record<string, unknown>).slice(0, 18));
    }
  }

  return normalizeText(values.join(" "));
}

function safeTarget(value: unknown) {
  const target = compactText(value, 900);
  if (!target.startsWith("/admin/events")) return "";
  return target;
}

function findBuilderTarget(activeFlowData?: Record<string, unknown> | null) {
  if (!activeFlowData) return "";
  const direct = safeTarget(activeFlowData.builderTarget);
  if (direct) return direct;

  const bridge = activeFlowData.menuEventQuoteBridge;
  if (bridge && typeof bridge === "object" && !Array.isArray(bridge)) {
    return safeTarget((bridge as Record<string, unknown>).builderTarget);
  }

  return "";
}

function simpleHash(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

function departmentKeyFromLabel(value: unknown) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function normalizeTenantDepartments(
  departments?: TenantDepartmentLike[] | null,
) {
  if (!Array.isArray(departments)) return [];

  return departments
    .map((dept) => {
      if (!dept) return null;
      const label = compactText(dept.label || dept.name, 80);
      if (!label) return null;
      return {
        id: compactText(dept.id, 120) || null,
        key: compactText(dept.key, 60) || departmentKeyFromLabel(label) || "reparto",
        label,
      };
    })
    .filter((dept): dept is { id: string | null; key: string; label: string } => Boolean(dept));
}

function normalizeTenantAreas(
  areas?: TenantAreaLike[] | null,
) {
  if (!Array.isArray(areas)) return [];

  return areas
    .map((area) => {
      if (!area) return null;
      const label = compactText(area.label || area.name, 80);
      if (!label) return null;
      return {
        id: compactText(area.id, 120) || null,
        key: compactText(area.key, 60) || departmentKeyFromLabel(label) || "area",
        label,
      };
    })
    .filter((area): area is { id: string | null; key: string; label: string } => Boolean(area));
}

function defaultServiceOrderDepartments() {
  return [{ key: "generale", label: "Generale", id: null }];
}

function getLocalISODate() {
  const d = new Date();
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function buildEventQuoteServiceOrderDraft(args: {
  userMessage: string;
  builderTarget: string | null;
  tenantDepartments?: TenantDepartmentLike[] | null;
  tenantAreas?: TenantAreaLike[] | null;
}) {
  const serviceDate = getLocalISODate();
  const departments = normalizeTenantDepartments(args.tenantDepartments);
  const areas = normalizeTenantAreas(args.tenantAreas);
  const serviceDepartments = departments.length
    ? departments
    : defaultServiceOrderDepartments();
  const departmentLabels = departments.length
    ? serviceDepartments.map((dept) => dept.label).join(", ")
    : "consegna generale da rifinire sui reparti del locale";
  const areaLine = areas.length
    ? `Aree o zone del locale da considerare: ${areas.map((area) => area.label).join(", ")}.`
    : "";
  const sourceMessage = compactText(
    [
      "Preparare ordine di servizio collegato al preventivo/evento.",
      args.userMessage ? `Richiesta attuale: ${args.userMessage}` : "",
      args.builderTarget ? `Bozza evento: ${args.builderTarget}` : "",
      `Controllare prima del servizio con i reparti del locale: ${departmentLabels}.`,
      areaLine,
      "Verificare allestimento, orari, coperti, menu, allergeni, prezzo confermato e invio cliente.",
      "Prezzo, allergeni, disponibilita e invio cliente restano da confermare.",
    ]
      .filter(Boolean)
      .join(" "),
    1200,
  );
  const requestKey = simpleHash(
    [serviceDate, args.builderTarget || "", sourceMessage].join("|"),
  );

  return {
    requestId: `nora-event-quote-service-order:${serviceDate}:${requestKey}`,
    serviceDate,
    title: "Bozza ordine di servizio da preventivo evento",
    message: [
      `ORDINE DI SERVIZIO DA PREVENTIVO · ${serviceDate}`,
      "",
      "CONSEGNA OPERATIVA",
      sourceMessage,
      "",
      "DA AGGIORNARE SE CAMBIA IL PREVENTIVO",
      "- data o orario",
      "- persone/coperti",
      "- menu o portate",
      "- allergeni o note cliente",
      "- prezzo o condizioni confermate",
      "- invio o conferma cliente",
    ].join("\n"),
    departments: serviceDepartments,
    areas,
    criticalities: [
      "Bozza operativa collegata a preventivo/evento: verificare dati cliente prima di consegnarla allo staff.",
      "Prezzo, allergeni, disponibilita e invio cliente restano da confermare.",
    ],
    sourceMessage,
  };
}

function isEventQuoteText(text: string) {
  return hasAny(text, [
    "preventivo",
    "preventivi",
    "proposta evento",
    "proposta per evento",
    "menu evento",
    "festa",
    "feste",
    "banchetto",
    "banchetti",
    "cerimonia",
    "comunione",
    "cresima",
    "matrimonio",
    "compleanno",
    "richiesta evento",
    "richieste evento",
  ]);
}

function asksQuoteHelp(text: string) {
  if (!isEventQuoteText(text)) return false;

  return (
    hasAny(text, [
      "mi dai una mano",
      "mi fai una mano",
      "aiutami",
      "aiuto",
      "prepara",
      "preparami",
      "scrivi",
      "rispondi",
      "manda",
      "mandare",
      "invia",
      "inviare",
      "fare",
      "facciamo",
      "bozza",
      "proposta",
    ]) ||
    /\b(vorrei|devo|posso|puoi|serve|facciamo)\b/.test(text)
  );
}

function activeContextLooksLikeEventQuote(args: {
  activeFlowData?: Record<string, unknown> | null;
  clientRecentTurn?: ClientRecentTurnLike;
  clientOperationalSnapshot?: ClientOperationalSnapshotLike;
  uiContext?: AssistantUiContext | null;
}) {
  const activeText = recordText(args.activeFlowData);
  const recentText = normalizeText(
    [
      args.clientRecentTurn?.lastUserMessage,
      args.clientRecentTurn?.lastAssistantLead,
      args.clientRecentTurn?.currentIntent,
      args.clientRecentTurn?.currentPriority,
      args.clientRecentTurn?.lastMicroGoal,
      args.clientRecentTurn?.lastRecommendedNextStep,
      args.clientRecentTurn?.lastModuleKey,
      args.clientRecentTurn?.lastPageKey,
    ].filter(Boolean).join(" "),
  );
  const snapshotText = normalizeText(
    [
      args.clientOperationalSnapshot?.taskKind,
      args.clientOperationalSnapshot?.taskDomain,
      args.clientOperationalSnapshot?.currentStep,
      args.clientOperationalSnapshot?.nextUsefulAction,
      args.clientOperationalSnapshot?.primaryPendingQuestion,
      args.clientOperationalSnapshot?.riskLabel,
      ...(args.clientOperationalSnapshot?.protectedDomains || []),
      ...(args.clientOperationalSnapshot?.constraintLabels || []),
    ].filter(Boolean).join(" "),
  );
  const uiText = normalizeText(
    [
      args.uiContext?.pathname,
      args.uiContext?.pageKey,
      args.uiContext?.moduleKey,
      args.uiContext?.doc?.title,
      args.uiContext?.doc?.section,
    ].filter(Boolean).join(" "),
  );
  const combined = [activeText, recentText, snapshotText, uiText]
    .filter(Boolean)
    .join(" ");

  return (
    isEventQuoteText(combined) ||
    combined.includes("menu_event_quote_bridge") ||
    combined.includes("event_menu") ||
    combined.includes("events") ||
    combined.includes("/admin/events")
  );
}

function buildAnswer(args: {
  builderTarget: string | null;
  activeQuoteContext: boolean;
}) {
  const lines = [
    "Si. Restiamo sul preventivo, senza cambiare discorso.",
    "",
    "Preparato:",
    "- traccia cliente: evento, persone, data, richiesta e tono della risposta;",
    "- blocco proposta: menu o soluzione da offrire, condizioni e punti da controllare;",
    "- promemoria interno: prezzo, allergeni, disponibilita e invio restano da confermare.",
    "- bozza ordine di servizio: preparo una traccia interna sui reparti del locale, da salvare solo quando la confermi.",
    "",
    "Da confermare:",
    "- prezzo finale;",
    "- disponibilita della data;",
    "- allergeni o menu visibili al cliente;",
    "- invio al cliente.",
  ];

  if (args.builderTarget) {
    lines.push(
      "",
      "Ti riporto alla bozza evento gia preparata: da li lavoriamo il preventivo senza perdere il filo.",
      'Se vuoi salvare anche la bozza ordine di servizio collegata, scrivi "confermo". Se cambia qualcosa nel preventivo, la aggiorno prima del salvataggio.',
    );
  } else if (args.activeQuoteContext) {
    lines.push(
      "",
      "Mi manca solo il punto preciso da agganciare: quale richiesta evento o cliente stiamo chiudendo?",
      'Intanto tengo pronta anche la bozza ordine di servizio: appena mi confermi il riferimento, la salvo o la aggiorno.',
    );
  } else {
    lines.push(
      "",
      "Parto dagli Eventi: scegliamo richiesta o cliente, poi preparo la bozza senza inviare nulla.",
    );
  }

  return lines.join("\n");
}

export function buildNoraEventQuoteContinuityGuard(args: {
  userMessage: string;
  activeFlowData?: Record<string, unknown> | null;
  clientRecentTurn?: ClientRecentTurnLike;
  clientOperationalSnapshot?: ClientOperationalSnapshotLike;
  uiContext?: AssistantUiContext | null;
  tenantDepartments?: TenantDepartmentLike[] | null;
  tenantAreas?: TenantAreaLike[] | null;
}): NoraEventQuoteContinuityGuard {
  const text = normalizeText(args.userMessage);
  const messageAsksQuoteHelp = asksQuoteHelp(text);
  const activeQuoteContext = activeContextLooksLikeEventQuote(args);
  const builderTarget = findBuilderTarget(args.activeFlowData) || null;
  const shouldUse = messageAsksQuoteHelp || (activeQuoteContext && isEventQuoteText(text));
  const shouldAnswerLocally = shouldUse && (messageAsksQuoteHelp || activeQuoteContext);
  const confidence =
    builderTarget || (messageAsksQuoteHelp && activeQuoteContext)
      ? "high"
      : messageAsksQuoteHelp
        ? "medium"
        : "low";

  const reason = !shouldUse
    ? "no_event_quote_continuity_signal"
    : builderTarget
      ? "event_quote_builder_target_active"
      : activeQuoteContext
        ? "event_quote_context_active"
        : "event_quote_help_requested";

  const answer = buildAnswer({ builderTarget, activeQuoteContext });
  const serviceOrderPreparedAction = shouldUse
    ? buildEventQuoteServiceOrderDraft({
        userMessage: args.userMessage,
        builderTarget,
        tenantDepartments: args.tenantDepartments,
        tenantAreas: args.tenantAreas,
      })
    : null;
  const action: AssistantAction = builderTarget
    ? { type: "navigate", target: builderTarget }
    : messageAsksQuoteHelp
      ? { type: "navigate", target: "/admin/events" }
      : { type: "none" };

  const flowData = {
    topic: "event_quote_continuity_guard",
    operatingContextDomain: "events",
    operatingContextStep: builderTarget ? 3 : 2,
    eventQuoteContinuity: {
      activeQuoteContext,
      builderTarget,
      writeApplied: false,
      externalSendApplied: false,
      needsConfirmation: [
        "prezzo finale",
        "disponibilita data",
        "allergeni/menu cliente",
        "invio al cliente",
      ],
    },
    serviceOrderPreparedAction,
    eventQuoteServiceOrderDraft: serviceOrderPreparedAction
      ? {
          prepared: true,
          source: "event_quote_continuity_guard",
          tenantDepartmentCount: normalizeTenantDepartments(args.tenantDepartments).length,
          tenantAreaCount: normalizeTenantAreas(args.tenantAreas).length,
          saveRequiresConfirmation: true,
          updateBeforeSave: true,
        }
      : null,
  };

  const promptBlock = shouldUse
    ? [
        "NORA_EVENT_QUOTE_CONTINUITY_GUARD",
        "- Il messaggio riguarda un preventivo, una proposta evento, una festa o un menu evento.",
        "- Mantieni il filo su richiesta evento/cliente/preventivo: non deviare su food cost generico, categorie menu astratte o consulenza non richiesta.",
        "- Se esiste una bozza/builder evento nel contesto, continua da quella.",
        "- Distingui sempre: bozza preparata, prezzo da confermare, allergeni/menu da confermare, disponibilita da confermare, invio cliente da confermare.",
        "- Quando lavori su un preventivo/evento, proponi anche la bozza ordine di servizio interna usando reparti e aree reali del locale quando presenti: non inviarla allo staff e non dire salvata finche il writer non conferma.",
        "- Se cambiano data, persone, menu, prezzo, allergeni o note cliente, aggiorna la bozza ordine di servizio prima del salvataggio.",
        "- Non dire mai che il preventivo e stato inviato, salvato o confermato se il sistema non lo ha fatto davvero.",
      ].join("\n")
    : "";

  return {
    shouldUse,
    shouldAnswerLocally,
    reason,
    confidence,
    activeQuoteContext,
    messageAsksQuoteHelp,
    builderTarget,
    promptBlock,
    answer,
    action,
    flowData,
    meta: {
      noraEventQuoteContinuityGuard: {
        used: shouldUse,
        localAnswer: shouldAnswerLocally,
        reason,
        confidence,
        activeQuoteContext,
        messageAsksQuoteHelp,
        builderTarget,
        serviceOrderDraftPrepared: !!serviceOrderPreparedAction,
      },
    },
  };
}

export function answerLooksOffTopicForEventQuote(args: {
  answer: string;
  guard?: NoraEventQuoteContinuityGuard | null;
}) {
  const guard = args.guard ?? null;
  if (!guard?.shouldUse) return false;

  const answer = normalizeText(args.answer);
  if (!answer) return true;

  const mentionsQuote = isEventQuoteText(answer);
  const mentionsConfirmation = hasAny(answer, [
    "da confermare",
    "confermare",
    "prezzo",
    "allergeni",
    "disponibilita",
    "invio",
    "cliente",
  ]);
  const driftsToFoodCost =
    hasAny(answer, ["food cost", "margine", "costo piatto", "ricetta"]) &&
    !mentionsQuote;

  return driftsToFoodCost || !mentionsQuote || !mentionsConfirmation;
}
