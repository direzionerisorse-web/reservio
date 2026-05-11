import type { ParsedIntent } from "../2_nlp_and_parsing";
import {
  buildReply,
  setActiveFlow,
  normalizeDateInput,
  normalizeTime,
  type AssistantReply,
  type ReservationDraft,
  type AssistantAction,
} from "../1_core";

import {
  PendingReservationCancelFlow,
  PendingReservationCancelSelectionFlow,
  PendingReservationDuplicateCreateFlow,
  PendingReservationSelectionFlow,
  PendingReservationUpdateFlow,
  ReservationRowLite,
  ReservationUpdatePatch,
  isAffirmativeUserMessage,
  isCancellationIntent,
  isConfirmReservationCancelFlow,
  isConfirmReservationDuplicateCreateFlow,
  isConfirmReservationUpdateFlow,
  isDuplicateReservationCreateAbortMessage,
  isDuplicateReservationCreateAsNewMessage,
  isModificationIntent,
  isNegativeUserMessage,
  isSelectReservationToCancelFlow,
  isSelectReservationToModifyFlow,
  mergeReservationDrafts,
  normPhone,
  normalizeDraftDateValue,
  normalizeDraftTimeValue,
  normalizeReservationPatch,
  pickCandidateFromSelection,
} from "./shared";
import {
  buildOperationalAssessmentLead,
  buildOperationalAssessmentReasonLine,
  buildOperationalRecommendedActionLine,
  buildReservationCancelConfirmationText,
  buildReservationCandidateChoiceText,
  buildReservationCreatedAnswer,
  buildReservationDuplicateNextStepHint,
  buildReservationPatchLines,
  buildReservationUpdateConfirmationText,
  formatReservationLiteForUser,
  sanitizeFinalReservationAnswer,
} from "./formatters";
import {
  cancelReservationById,
  createReservationFromDraft,
  findPotentialDuplicateReservations,
  findReservationToModify,
  getReservationById,
  updateReservationWithPatch,
} from "./db";
import {
  buildOperationalDuplicateAssessment,
  type ReservationOperationalAssessment,
} from "./operational-assessment";
import { buildReservationChoiceCard } from "../assistant_choice_card";
type AssistantReplyLike = AssistantReply;

type OperatorExecutionOptionsLike = {
  autoCreateReservations?: boolean;
  autoSendWhatsApp?: boolean;
  restaurantId?: string | null;
  sessionId?: string | null;
  uiContext?: any;
};

type OperatorOperationsMetaLike = {
  createdReservationId?: string;
  whatsappMessageId?: string | null;
  errors: string[];
  reservationMissingFields?: string[];
};

type HandleFlowsArgs = {
  parsed: ParsedIntent;
  userMessage: string;
  reply: AssistantReply;
  draft: ReservationDraft | null;
  activeFlow?: any;
  restaurantId?: string | null;
  effective?: OperatorExecutionOptionsLike;
  operations?: OperatorOperationsMetaLike;
};

function isCustomerComplaintResponseMessage(message: string): boolean {
  const text = String(message || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return false;

  const hasComplaint =
    text.includes("cliente") ||
    text.includes("ospite") ||
    text.includes("reclamo") ||
    text.includes("lamenta") ||
    text.includes("lamentato") ||
    text.includes("si lamenta") ||
    text.includes("arrabbiato") ||
    text.includes("deluso") ||
    text.includes("insoddisfatto") ||
    text.includes("aspettato troppo") ||
    text.includes("attesa troppo") ||
    text.includes("atteso troppo");

  const wantsReply =
    text.includes("preparami") ||
    text.includes("prepara") ||
    text.includes("risposta") ||
    text.includes("messaggio") ||
    text.includes("whatsapp") ||
    text.includes("come rispondo") ||
    text.includes("cosa gli dico") ||
    text.includes("cosa dico");

  return hasComplaint && wantsReply;
}

function normalizeUiPath(v?: string | null) {
  return String(v || "").trim().toLowerCase();
}

function shouldRouteToReservations(uiContext?: any) {
  const pageKey = normalizeUiPath(uiContext?.pageKey);
  const moduleKey = normalizeUiPath(uiContext?.moduleKey);
  const pathname = normalizeUiPath(uiContext?.pathname);

  return !(
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "reservation_form" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "reservation_form" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni")
  );
}

function reservationModuleAction(
  currentReply?: AssistantReply | null,
  uiContext?: any,
): AssistantAction {
  if (!shouldRouteToReservations(uiContext)) {
    return currentReply?.action || { type: "none" };
  }

  return {
    type: "navigate",
    target: "/admin/reservations/manage",
  };
}

function buildSimpleReply(
  answer: string,
  currentReply?: AssistantReply | null,
  extras?: Record<string, any>,
  action?: AssistantAction,
): AssistantReplyLike {
  const mergedMeta = {
    ...(currentReply?.meta || {}),
    ...(extras || {}),
  };

  const restaurantId =
    mergedMeta?.restaurantId ||
    mergedMeta?.restaurant_id ||
    currentReply?.meta?.restaurantId ||
    currentReply?.meta?.restaurant_id ||
    null;

  const sessionId =
    mergedMeta?.sessionId ||
    mergedMeta?.session_id ||
    currentReply?.meta?.sessionId ||
    currentReply?.meta?.session_id ||
    null;

  if (restaurantId && !mergedMeta.restaurantId && !mergedMeta.restaurant_id) {
    mergedMeta.restaurantId = restaurantId;
  }
  if (sessionId && !mergedMeta.sessionId && !mergedMeta.session_id) {
    mergedMeta.sessionId = sessionId;
  }

  const nextReply = buildReply(
    sanitizeFinalReservationAnswer(answer) || answer,
    action || currentReply?.action || { type: "none" },
    mergedMeta,
  );

  if (Object.prototype.hasOwnProperty.call(mergedMeta, "flowSuggested")) {
    const flowSuggested = mergedMeta.flowSuggested;

    if (
      flowSuggested &&
      typeof flowSuggested === "object" &&
      flowSuggested.type &&
      flowSuggested.type !== "none"
    ) {
      setActiveFlow(
        {
          type: String(flowSuggested.type),
          step:
            typeof flowSuggested.step === "number" && Number.isFinite(flowSuggested.step)
              ? flowSuggested.step
              : 1,
          data:
            flowSuggested.data && typeof flowSuggested.data === "object"
              ? flowSuggested.data
              : {},
        },
        restaurantId,
        sessionId,
      );
    } else if (flowSuggested?.type === "none") {
      setActiveFlow(null, restaurantId, sessionId);
    }
  }

  return nextReply as AssistantReplyLike;
}

function buildReservationPostCreateOperationalNotes(args: {
  qrReady?: boolean;
  manualCustomerConfirmationReady?: boolean;
  notificationRequested?: boolean;
  notificationStage?: "not_requested" | "requested" | "sent" | "failed";
}) {
  const lines: string[] = ["Stato operativo:", "- Salvataggio interno: OK"];

  if (args.qrReady) {
    lines.push("- QR check-in: pronto");
  } else {
    lines.push("- QR check-in: non ancora confermato");
  }

  if (args.notificationRequested) {
    switch (args.notificationStage) {
      case "sent":
        lines.push("- Conferma cliente: inviata");
        break;
      case "failed":
        lines.push(
          "- Conferma cliente: invio non riuscito, meglio gestirla manualmente.",
        );
        break;
      case "requested":
        lines.push("- Conferma cliente: richiesta inviata, verifica in corso.");
        break;
      default:
        lines.push("- Conferma cliente: richiesta non ancora confermata.");
        break;
    }
  } else if (args.manualCustomerConfirmationReady) {
    lines.push("- Conferma cliente: pronta per invio manuale su WhatsApp");
  } else {
    lines.push("- Conferma cliente: non ancora pronta in modo operativo");
  }

  lines.push(
    "- Nota: considero concluso il salvataggio interno. La conferma al cliente è tracciata separatamente.",
  );

  return lines.join("\n");
}

function buildReservationDuplicateDifferencesSummary(
  reservations: ReservationRowLite[],
) {
  if (!Array.isArray(reservations) || reservations.length < 2) return [];

  const uniqueValues = (values: Array<string | number | null | undefined>) =>
    Array.from(
      new Set(
        values
          .map((v) => String(v ?? "").trim())
          .filter(Boolean),
      ),
    );

  const diffLines: string[] = [];

  const phones = uniqueValues(reservations.map((r) => r.phone));
  const pax = uniqueValues(reservations.map((r) => r.pax));
  const areas = uniqueValues(reservations.map((r) => r.area));
  const times = uniqueValues(reservations.map((r) => r.time));
  const dates = uniqueValues(reservations.map((r) => r.date));

  if (dates.length > 1) diffLines.push(`- Date coinvolte: ${dates.join(", ")}`);
  if (times.length > 1) diffLines.push(`- Orari coinvolti: ${times.join(", ")}`);
  if (pax.length > 1) diffLines.push(`- Pax coinvolti: ${pax.join(", ")}`);
  if (areas.length > 1) diffLines.push(`- Aree coinvolte: ${areas.join(", ")}`);
  if (phones.length > 1) diffLines.push(`- Telefoni coinvolti: ${phones.join(", ")}`);

  return diffLines;
}

function normalizeOperationalText(v?: string | null) {
  return String(v || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ")
    .replace(/[^\p{L}\p{N}\s:]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textIncludesAny(text: string, needles: string[]) {
  return needles.some((needle) => text.includes(needle));
}

function detectLocalReservationOperationalCheckMode(args: {
  parsed: ParsedIntent;
  userMessage: string;
  draft?: ReservationDraft | null;
}) {
  if (args.parsed.type === "reservation_duplicate_check") return "duplicate";
  if (args.parsed.type === "reservation_anomaly_check") return "anomaly";

  const text = normalizeOperationalText(args.userMessage);
  if (!text) return null;

  const hasCheckVerb = textIncludesAny(text, [
    "hai notato",
    "notato",
    "ci sono",
    "vedi",
    "controlla",
    "controllami",
    "trova",
    "cerca",
    "verifica",
    "fammi vedere",
    "guarda",
  ]);

  const hasDuplicateSignal = textIncludesAny(text, [
    "doppion",
    "duplicat",
    "ugual",
    "simil",
    "stess",
    "sospett",
    "conflitt",
    "non torna",
  ]);

  const hasAnomalySignal = textIncludesAny(text, [
    "anomali",
    "anomal",
    "sospett",
    "conflitt",
    "non torna",
    "stran",
    "proble",
    "critic",
  ]);

  if (
    textIncludesAny(text, [
      "turni",
      "turno",
      "staff",
      "squadra",
      "reparto",
      "copertura",
      "ruoli",
      "entrano",
      "escono",
    ])
  ) {
    return null;
  }

  const hasReservationScope =
    textIncludesAny(text, [
      "prenotaz",
      "nome",
      "area",
      "oggi",
      "domani",
      "dopodomani",
      "stasera",
      "orario",
      "fascia",
      "alle ",
      "verso le",
    ]) ||
    !!args.draft?.name ||
    !!args.draft?.date ||
    !!args.draft?.time ||
    !!args.draft?.area ||
    !!args.draft?.phone ||
    typeof args.draft?.pax === "number";

  if (!hasReservationScope) return null;

  if (hasCheckVerb && hasDuplicateSignal) return "duplicate";
  if (hasCheckVerb && hasAnomalySignal) return "anomaly";
  if (!hasCheckVerb && hasDuplicateSignal) return "duplicate";
  if (!hasCheckVerb && hasAnomalySignal) return "anomaly";

  return null;
}

function extractInlineReservationCorrection(
  userMessage: string,
  _baseDraft?: ReservationDraft | null,
): ReservationDraft | null {
  const text = String(userMessage || "").trim();
  if (!text) return null;

  const next: ReservationDraft = {};

  const paxPatterns = [
    /\bnon\s+\d+\s+ma\s+(\d{1,2})\b/i,
    /\banzi\s+(\d{1,2})\b/i,
    /\bmetti\s+(\d{1,2})\b/i,
    /\bsiamo\s+(\d{1,2})\b/i,
    /\bper\s+(\d{1,2})\b(?!\s*[:/.-])/i,
  ];

  for (const rx of paxPatterns) {
    const m = text.match(rx);
    if (m) {
      const pax = Number(m[1]);
      if (Number.isFinite(pax) && pax > 0) {
        next.pax = pax;
        break;
      }
    }
  }

  const timeMatch =
    text.match(/\bnon\s+\d{1,2}:\d{2}\s+ma\s+(\d{1,2}:\d{2})\b/i) ||
    text.match(/\balle\s+(\d{1,2}:\d{2})\b/i);

  if (timeMatch?.[1]) {
    next.time = timeMatch[1];
  }

  const dateHints = text.toLowerCase();
  if (dateHints.includes("oggi")) next.date = "oggi";
  else if (dateHints.includes("domani")) next.date = "domani";
  else if (dateHints.includes("dopodomani")) next.date = "dopodomani";

  const areaPatterns = [
    /\barea bimbi\b/i,
    /\bristorante\b/i,
    /\bfronte bar\b/i,
    /\bpiazzetta\b/i,
    /\bchiosco\b/i,
    /\bbouvette\b/i,
  ];

  for (const rx of areaPatterns) {
    const m = text.match(rx);
    if (m) {
      next.area = m[0].trim().toUpperCase();
      break;
    }
  }

  const phoneMatch = text.match(/\b(\+?\d{6,15})\b/);
  if (phoneMatch?.[1]) {
    next.phone = phoneMatch[1];
  }

  const nameAfterPer =
    text.match(/\bper\s+([A-Za-zÀ-ÿ' ]{2,40})$/i) ||
    text.match(/\bnon\s+[A-Za-zÀ-ÿ' ]+\s+ma\s+([A-Za-zÀ-ÿ' ]{2,40})$/i);

  if (nameAfterPer?.[1]) {
    const candidate = String(nameAfterPer[1]).trim();
    if (candidate && !/^\d+$/.test(candidate)) {
      next.name = candidate;
    }
  }

  const hasAny =
    !!next.name ||
    !!next.phone ||
    !!next.date ||
    !!next.time ||
    !!next.area ||
    typeof next.pax === "number";

  return hasAny ? next : null;
}

function keepNonEmptyString(
  incoming?: string | null,
  fallback?: string | null,
): string | undefined {
  const a = String(incoming || "").trim();
  if (a) return a;

  const b = String(fallback || "").trim();
  return b || undefined;
}

function keepMeaningfulNumber(
  incoming?: number | null,
  fallback?: number | null,
): number | undefined {
  if (typeof incoming === "number" && Number.isFinite(incoming)) return incoming;
  if (typeof fallback === "number" && Number.isFinite(fallback)) return fallback;
  return undefined;
}

function preserveKnownDraftFields(
  base?: ReservationDraft | null,
  next?: ReservationDraft | null,
): ReservationDraft | null {
  const a = base || null;
  const b = next || null;

  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;

  const merged: ReservationDraft = {
    ...a,
    ...b,
    name: keepNonEmptyString(b.name, a.name),
    phone: keepNonEmptyString(b.phone, a.phone),
    date: keepNonEmptyString(b.date, a.date),
    time: keepNonEmptyString(b.time, a.time),
    area: keepNonEmptyString(b.area, a.area),
    notes: keepNonEmptyString(b.notes, a.notes),
    pax: keepMeaningfulNumber(b.pax, a.pax),
    adults: keepMeaningfulNumber(b.adults, a.adults),
    children: keepMeaningfulNumber(b.children, a.children),
    meta: {
      ...(a.meta || {}),
      ...(b.meta || {}),
    },
  };

  if (
    typeof b.table_number === "number" &&
    Number.isFinite(b.table_number) &&
    b.table_number > 0
  ) {
    merged.table_number = b.table_number;
  } else if (
    typeof a.table_number === "number" &&
    Number.isFinite(a.table_number) &&
    a.table_number > 0
  ) {
    merged.table_number = a.table_number;
  } else if (b.table_number === null || a.table_number === null) {
    merged.table_number = null;
  }

  return merged;
}

function stabilizeReservationDraft(
  draft?: ReservationDraft | null,
): ReservationDraft | null {
  if (!draft) return null;

  const next: ReservationDraft = {
    ...draft,
  };

  const normalizedDate = normalizeDateInput(
    typeof draft.date === "string" ? draft.date : null,
  );
  if (normalizedDate) {
    next.date = normalizedDate;
  }

  const normalizedTime = normalizeTime(
    typeof draft.time === "string" ? draft.time : null,
  );
  if (normalizedTime) {
    next.time = normalizedTime;
  }

  return next;
}

function buildDuplicateCheckAnswer(args: {
  duplicates: ReservationRowLite[];
  draft?: ReservationDraft | null;
  anomalyMode?: boolean;
}): {
  answer: string;
  assessment: ReservationOperationalAssessment | null;
} {
  const duplicates = Array.isArray(args.duplicates) ? args.duplicates.slice(0, 5) : [];
  const draft = args.draft || null;
  const anomalyMode = !!args.anomalyMode;

  if (!duplicates.length) {
    const scopeBits: string[] = [];

    if (draft?.name) scopeBits.push(`nome ${draft.name}`);
    if (draft?.date) scopeBits.push(`data ${draft.date}`);
    if (draft?.time) scopeBits.push(`ora ${draft.time}`);
    if (draft?.area) scopeBits.push(`area ${draft.area}`);

    const scope =
      scopeBits.length > 0
        ? ` con i filtri che ho capito (${scopeBits.join(" · ")})`
        : "";

    return {
      answer: anomalyMode
        ? `Non vedo anomalie forti o doppioni evidenti${scope}. Se vuoi posso allargare il controllo a tutta la giornata oppure concentrarmi su un nome, una fascia oraria o un’area precisa.`
        : `Non vedo doppioni forti${scope}. Se vuoi posso allargare il controllo a tutta la giornata oppure concentrarmi su un nome, una fascia oraria o un’area precisa.`,
      assessment: null,
    };
  }

  const assessment = buildOperationalDuplicateAssessment({
    duplicates,
    draft,
    anomalyMode,
  });

  const safeAssessment: ReservationOperationalAssessment = assessment || {
    issueType: "suspicious_similarity",
    certainty: "low",
    severity: "low",
    recommendedAction: "widen_search",
    shortReason: "Vedo alcune somiglianze da verificare.",
    operatorHint: "Meglio fare ancora un controllo rapido.",
    reasonBits: [],
  };

  const detailBlocks = duplicates.map((r, index) => {
    return [`${index + 1}.`, formatReservationLiteForUser(r)].join("\n");
  });

  const diffLines = buildReservationDuplicateDifferencesSummary(duplicates);

  const finalLines: string[] = [
    buildOperationalAssessmentLead({
      assessment: safeAssessment,
      duplicates,
      anomalyMode,
    }),
    `Valutazione: certezza ${safeAssessment.certainty} · priorità ${safeAssessment.severity}.`,
    buildOperationalAssessmentReasonLine(safeAssessment),
    buildOperationalRecommendedActionLine(safeAssessment),
    "",
    ...detailBlocks,
  ];

  if (diffLines.length > 0) {
    finalLines.push("", "Differenze rilevate:", ...diffLines);
  }

  finalLines.push("");

  finalLines.push(
    buildReservationDuplicateNextStepHint({
      assessment: safeAssessment,
      duplicates,
    }),
  );

  return {
    answer: finalLines.join("\n"),
    assessment,
  };
}

function buildPostCreateReservationSummary(
  reservation: ReservationRowLite,
  draft?: ReservationDraft | null,
) {
  return {
    id: reservation.id,
    name: reservation.name || draft?.name || "",
    phone: reservation.phone || draft?.phone || "",
    date: reservation.date || draft?.date || "",
    time: reservation.time || draft?.time || "",
    pax:
      typeof reservation.pax === "number" && reservation.pax > 0
        ? reservation.pax
        : draft?.pax ??
          ((draft?.adults ?? 0) + (draft?.children ?? 0) || 1),
    area: reservation.area || draft?.area || "",
  };
}

function buildPendingUpdateFlowFromReservation(args: {
  reservation: ReservationRowLite;
  restaurantId: string;
  draft?: ReservationDraft | null;
}) {
  return {
    reservationId: args.reservation.id,
    restaurantId: args.restaurantId,
    originalReservation: args.reservation,
    patchDraft: args.draft || {},
    requestedChanges: {},
    requestedChangeLines: [],
  } satisfies PendingReservationUpdateFlow;
}

function hasMeaningfulDraftDelta(args: {
  previous?: ReservationDraft | null;
  next?: ReservationDraft | null;
}) {
  const prev = args.previous || {};
  const next = args.next || {};

  const keys: Array<keyof ReservationDraft> = [
    "name",
    "phone",
    "date",
    "time",
    "area",
    "notes",
    "pax",
    "adults",
    "children",
  ];

  return keys.some((key) => {
    const a = (prev as any)?.[key];
    const b = (next as any)?.[key];

    if (typeof a === "string" || typeof b === "string") {
      return String(a || "").trim() !== String(b || "").trim();
    }

    return a !== b;
  });
}

function looksLikeReservationUuid(value: string | null | undefined) {
  const text = String(value || "").trim().toLowerCase();

  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
    text,
  );
}

function safeReservationAreaChoiceLabel(value: string | null | undefined) {
  const text = String(value || "").trim();
  if (!text || looksLikeReservationUuid(text)) return "";

  return text;
}

function buildReservationCandidateSelectionChoiceCard(args: {
  title: string;
  subtitle: string;
  candidates: ReservationRowLite[];
  actionLabel?: string;
}) {
  return buildReservationChoiceCard({
    title: args.title,
    subtitle: args.subtitle,
    reservations: args.candidates.slice(0, 5).map((reservation, index) => ({
      guestName: reservation.name || `Prenotazione ${index + 1}`,
      date: reservation.date || null,
      time: reservation.time || null,
      pax: reservation.pax || null,
      area: safeReservationAreaChoiceLabel(reservation.area) || null,
      phone: reservation.phone || null,
      badge: `Scelta ${index + 1}`,
      quickReply: String(index + 1),
      actionLabel: args.actionLabel || "Scegli",
    })),
  });
}

function buildReservationDraftRecap(draft?: ReservationDraft | null) {
  const pax =
    draft?.pax ??
    ((draft?.adults ?? 0) + (draft?.children ?? 0) || null);

  return [
    `• Nome: ${draft?.name || "—"}`,
    `• Telefono: ${draft?.phone || "—"}`,
    `• Data: ${normalizeDraftDateValue(draft?.date) || "—"}`,
    `• Ora: ${normalizeDraftTimeValue(draft?.time) || "—"}`,
    `• Pax: ${pax ?? "—"}`,
    `• Area: ${draft?.area || "—"}`,
  ].join("\n");
}

async function handleReservationDuplicateOrAnomalyCheck(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const detectedMode = detectLocalReservationOperationalCheckMode({
    parsed: args.parsed,
    userMessage: args.userMessage,
    draft: args.parsed.reservationDraft || args.draft || null,
  });

  const isDuplicateCheck = detectedMode === "duplicate";
  const isAnomalyCheck = detectedMode === "anomaly";

  if (!isDuplicateCheck && !isAnomalyCheck) {
    return null;
  }

  const restaurantId = String(args.restaurantId || args.effective?.restaurantId || "").trim();
  if (!restaurantId) {
    return buildSimpleReply(
      "⚠️ Non riesco a controllare doppioni o anomalie perché manca il restaurantId.",
      args.reply,
      {
        duplicateCheckError: "missing_restaurant_id",
        duplicateCheckDetectedLocally: detectedMode !== null,
      },
      { type: "none" },
    );
  }

  const draft =
    args.parsed.reservationDraft ||
    args.draft ||
    ({
      source: "chat",
      meta: { raw: args.userMessage, duplicate_check_fallback: true },
    } as ReservationDraft);

  const duplicates = await findPotentialDuplicateReservations({
    restaurantId,
    draft,
  });

  const duplicateAnswer = buildDuplicateCheckAnswer({
    duplicates,
    draft,
    anomalyMode: isAnomalyCheck,
  });

  return buildSimpleReply(
    duplicateAnswer.answer,
    args.reply,
    {
      duplicateCheckCompleted: true,
      duplicateCheckMode: isDuplicateCheck ? "duplicate" : "anomaly",
      duplicateCheckDetectedLocally:
        args.parsed.type !== "reservation_duplicate_check" &&
        args.parsed.type !== "reservation_anomaly_check",
      duplicateCheckCount: duplicates.length,
      duplicateCheckFilters: {
        name: draft?.name || null,
        phone: draft?.phone || null,
        date: draft?.date || null,
        time: draft?.time || null,
        area: draft?.area || null,
        pax: typeof draft?.pax === "number" ? draft.pax : null,
      },
      duplicateCheckAssessment: duplicateAnswer.assessment
        ? {
            issueType: duplicateAnswer.assessment.issueType,
            certainty: duplicateAnswer.assessment.certainty,
            severity: duplicateAnswer.assessment.severity,
            recommendedAction: duplicateAnswer.assessment.recommendedAction,
            shortReason: duplicateAnswer.assessment.shortReason,
            operatorHint: duplicateAnswer.assessment.operatorHint,
            reasonBits: duplicateAnswer.assessment.reasonBits,
          }
        : null,
      duplicateReservationsFound: duplicates.slice(0, 5).map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone,
        date: r.date,
        time: r.time,
        pax: r.pax,
        area: r.area,
        status: (r as any)?.status || null,
      })),
      flowSuggested: { type: "none" },
    },
    { type: "none" },
  );
}

export function buildReservationUpdatePatchFromDraft(args: {
  original: ReservationRowLite;
  draft: ReservationDraft;
}): { patch: ReservationUpdatePatch; lines: string[] } {
  const patch: ReservationUpdatePatch = {};
  const lines = buildReservationPatchLines({
    original: args.original,
    patch: normalizeReservationPatch({
      name: args.draft.name,
      phone: args.draft.phone,
      date: args.draft.date,
      time: args.draft.time,
      pax: args.draft.pax,
      adults:
        typeof args.draft.adults === "number" ? args.draft.adults : undefined,
      children:
        typeof args.draft.children === "number" ? args.draft.children : undefined,
      area: args.draft.area,
      notes: args.draft.notes,
    }),
  });

  const normalized = normalizeReservationPatch({
    name: args.draft.name,
    phone: args.draft.phone,
    date: args.draft.date,
    time: args.draft.time,
    pax: args.draft.pax,
    adults:
      typeof args.draft.adults === "number" ? args.draft.adults : undefined,
    children:
      typeof args.draft.children === "number" ? args.draft.children : undefined,
    area: args.draft.area,
    notes: args.draft.notes,
  });

  if (normalized.name && normalized.name !== (args.original.name || "")) {
    patch.name = normalized.name;
  }
  if (normalized.phone && normalized.phone !== (args.original.phone || "")) {
    patch.phone = normalized.phone;
  }
  if (normalized.date && normalized.date !== (args.original.date || "")) {
    patch.date = normalized.date;
  }
  if (normalized.time && normalized.time !== (args.original.time || "")) {
    patch.time = normalized.time;
  }
  if (normalized.area && normalized.area !== (args.original.area || "")) {
    patch.area = normalized.area;
  }
  if (normalized.notes && normalized.notes !== (args.original.notes || "")) {
    patch.notes = normalized.notes;
  }
  if (typeof normalized.pax === "number" && normalized.pax > 0) {
    patch.pax = normalized.pax;
  }
  if (typeof normalized.adults === "number" || normalized.adults === null) {
    patch.adults = normalized.adults ?? null;
  }
  if (typeof normalized.children === "number" || normalized.children === null) {
    patch.children = normalized.children ?? null;
  }

  return {
    patch: normalizeReservationPatch(patch),
    lines,
  };
}

export function hasReservationUpdatePatch(
  patch: Partial<ReservationUpdatePatch> | null | undefined,
): boolean {
  const normalized = normalizeReservationPatch(patch ?? {});
  return Object.keys(normalized).length > 0;
}

async function handleConfirmDuplicateReservationCreateFlow(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const flow = args.activeFlow;
  if (!isConfirmReservationDuplicateCreateFlow(flow)) return null;

  const pending = (flow?.data || null) as PendingReservationDuplicateCreateFlow | null;
  const restaurantId = String(args.restaurantId || "").trim();

  if (
    !restaurantId ||
    !pending ||
    !pending.restaurantId ||
    String(pending.restaurantId) !== restaurantId ||
    !pending.draft
  ) {
    return buildSimpleReply(
      "Non ho più una verifica duplicato affidabile aperta. Dimmi di nuovo i dati della prenotazione e riparto subito.",
      args.reply,
      { flowSuggested: { type: "none" } },
      reservationModuleAction(args.reply, args.effective?.uiContext),
    );
  }

  const parsedDraftPatch = args.parsed.reservationDraft
    ? ({ ...args.parsed.reservationDraft } as ReservationDraft)
    : null;

  const inlineDraftPatch = extractInlineReservationCorrection(
    args.userMessage,
    pending.draft || null,
  );

  const mergedDraftPatch = stabilizeReservationDraft(
    preserveKnownDraftFields(parsedDraftPatch, inlineDraftPatch),
  );

  const refinementDraft = stabilizeReservationDraft(
    preserveKnownDraftFields(
      pending.draft || null,
      mergeReservationDrafts(pending.draft || null, mergedDraftPatch),
    ),
  );

  const hasDraftCorrection = hasMeaningfulDraftDelta({
    previous: pending.draft,
    next: refinementDraft,
  });

  if (hasDraftCorrection && refinementDraft) {
    const duplicates = await findPotentialDuplicateReservations({
      restaurantId,
      draft: refinementDraft,
    });

    const decisionLockedAsNew = !!pending.userConfirmedCreateAsNew;

    if (duplicates.length > 0) {
      const top = duplicates[0];

      if (decisionLockedAsNew) {
        return buildSimpleReply(
          `⚠️ Ho aggiornato i dati della nuova prenotazione in verifica.\n\nDati corretti finora:\n${buildReservationDraftRecap(
            refinementDraft,
          )}\n\nResta una prenotazione molto simile già presente:\n\n${formatReservationLiteForUser(
            top,
          )}\n\nTengo comunque questa come nuova prenotazione. Se i dati sono completi, al prossimo confermo il salvataggio.`,
          args.reply,
          {
            duplicateReservationCandidate: {
              id: top.id,
              name: top.name,
              phone: top.phone,
              date: top.date,
              time: top.time,
              pax: top.pax,
              area: top.area,
            },
            duplicateReservationDraftRefined: true,
            duplicateReservationDecisionLocked: "create_as_new",
            flowSuggested: {
              type: "confirm_reservation_duplicate_create",
              data: {
                ...pending,
                draft: refinementDraft,
                duplicateCandidate: top,
                userConfirmedCreateAsNew: true,
                originalUserMessage: args.userMessage,
              } satisfies PendingReservationDuplicateCreateFlow,
            },
          },
          reservationModuleAction(args.reply, args.effective?.uiContext),
        );
      }

      return buildSimpleReply(
        `⚠️ Ho aggiornato i dati della prenotazione in verifica.\n\nDati corretti finora:\n${buildReservationDraftRecap(
          refinementDraft,
        )}\n\nHo ancora trovato una prenotazione molto simile:\n\n${formatReservationLiteForUser(
          top,
        )}\n\nVuoi registrarla come nuova prenotazione oppure è un doppione?`,
        args.reply,
        {
          duplicateReservationCandidate: {
            id: top.id,
            name: top.name,
            phone: top.phone,
            date: top.date,
            time: top.time,
            pax: top.pax,
            area: top.area,
          },
          duplicateReservationDraftRefined: true,
          flowSuggested: {
            type: "confirm_reservation_duplicate_create",
            data: {
              ...pending,
              draft: refinementDraft,
              duplicateCandidate: top,
              originalUserMessage: args.userMessage,
            } satisfies PendingReservationDuplicateCreateFlow,
          },
        },
        reservationModuleAction(args.reply, args.effective?.uiContext),
      );
    }

    if (decisionLockedAsNew) {
      return buildSimpleReply(
        `Perfetto, ho corretto i dati della nuova prenotazione.\n\nDati aggiornati:\n${buildReservationDraftRecap(
          refinementDraft,
        )}\n\nAdesso non vedo più un doppione forte. Se i dati sono completi, al prossimo confermo la registrazione.`,
        args.reply,
        {
          duplicateReservationDraftRefined: true,
          duplicateReservationDecisionLocked: "create_as_new",
          flowSuggested: {
            type: "confirm_reservation_duplicate_create",
            data: {
              ...pending,
              draft: refinementDraft,
              duplicateCandidate: null,
              userConfirmedCreateAsNew: true,
              originalUserMessage: args.userMessage,
            } satisfies PendingReservationDuplicateCreateFlow,
          },
        },
        reservationModuleAction(args.reply, args.effective?.uiContext),
      );
    }

    return buildSimpleReply(
      `Perfetto, ho corretto i dati della prenotazione in verifica.\n\nDati aggiornati:\n${buildReservationDraftRecap(
        refinementDraft,
      )}\n\nAdesso non vedo più un doppione forte. Se vuoi, procedo a registrarla come nuova prenotazione.`,
      args.reply,
      {
        duplicateReservationDraftRefined: true,
        flowSuggested: {
          type: "confirm_reservation_duplicate_create",
          data: {
            ...pending,
            draft: refinementDraft,
            duplicateCandidate: null,
            originalUserMessage: args.userMessage,
          } satisfies PendingReservationDuplicateCreateFlow,
        },
      },
      reservationModuleAction(args.reply, args.effective?.uiContext),
    );
  }

  const wantsCreateAsNew =
    !!pending.userConfirmedCreateAsNew ||
    isDuplicateReservationCreateAsNewMessage(args.userMessage) ||
    (isAffirmativeUserMessage(args.userMessage) &&
      !isDuplicateReservationCreateAbortMessage(args.userMessage));

  const wantsAbortAsDuplicate =
    isDuplicateReservationCreateAbortMessage(args.userMessage) ||
    isNegativeUserMessage(args.userMessage);

  if (wantsAbortAsDuplicate) {
    const duplicateInfo = pending.duplicateCandidate
      ? formatReservationLiteForUser(pending.duplicateCandidate)
      : "";

    const answerLines = [
      "Va bene, non registro una nuova prenotazione.",
      duplicateInfo ? `\nPrenotazione già presente:\n\n${duplicateInfo}` : "",
      "",
      "Se devi ancora avvisare il cliente, posso restare sul flusso prenotazioni senza creare un doppione.",
    ].filter(Boolean);

    return buildSimpleReply(
      answerLines.join("\n"),
      args.reply,
      {
        duplicateReservationHandled: true,
        duplicateReservationAborted: true,
        duplicateReservationCandidate: pending.duplicateCandidate,
        flowSuggested: { type: "none" },
      },
      reservationModuleAction(args.reply, args.effective?.uiContext),
    );
  }

  if (wantsCreateAsNew) {
    const finalDraft = refinementDraft || pending.draft;

    const createResult = await createReservationFromDraft({
      draft: finalDraft,
      restaurantId,
      autoSendWhatsApp: !!args.effective?.autoSendWhatsApp,
    });

    if (!createResult.ok) {
      if (createResult.missing) {
        if (args.operations) {
          args.operations.reservationMissingFields = createResult.missing;
        }

        const draftStillOpen = finalDraft;

        return buildSimpleReply(
          `Perfetto, tengo questa come nuova prenotazione.\n\nMi mancano ancora solo questi dati per registrarla:\n• ${createResult.missing.join(
            "\n• ",
          )}\n\nQuello che ho già confermato:\n${buildReservationDraftRecap(
            draftStillOpen,
          )}`,
          args.reply,
          {
            reservationMissingFields: createResult.missing,
            duplicateReservationDecisionLocked: "create_as_new",
            flowSuggested: {
              type: "confirm_reservation_duplicate_create",
              data: {
                ...pending,
                draft: draftStillOpen,
                userConfirmedCreateAsNew: true,
                duplicateCandidate: pending.duplicateCandidate || null,
                originalUserMessage: args.userMessage,
              } satisfies PendingReservationDuplicateCreateFlow,
            },
          },
          reservationModuleAction(args.reply, args.effective?.uiContext),
        );
      }

      if (createResult.error && args.operations) {
        args.operations.errors.push(createResult.error);
      }

      return buildSimpleReply(
        "⚠️ Non sono riuscita a registrarla come nuova prenotazione in modo affidabile. Controllo da rifare prima di confermare il cliente.",
        args.reply,
        {
          reservationCreateError: createResult.error || true,
          flowSuggested: { type: "none" },
        },
        reservationModuleAction(args.reply, args.effective?.uiContext),
      );
    }

    if (args.operations && createResult.id) {
      args.operations.createdReservationId = createResult.id;
    }

    if (args.operations && createResult.whatsappMessageId) {
      args.operations.whatsappMessageId = createResult.whatsappMessageId;
    }

    const createdReservation =
      (await getReservationById({
        restaurantId,
        reservationId: String(createResult.id || ""),
      })) ||
      ({
        id: String(createResult.id || ""),
        name: finalDraft.name || "",
        phone: finalDraft.phone || "",
        date: normalizeDraftDateValue(finalDraft.date),
        time: normalizeDraftTimeValue(finalDraft.time),
        pax:
          finalDraft.pax ??
          ((finalDraft.adults ?? 0) + (finalDraft.children ?? 0) || 1),
        area: finalDraft.area || "",
        notes: finalDraft.notes || "",
      } as ReservationRowLite);

    const baseAnswer = buildReservationCreatedAnswer({
      baseAnswer: "✅ Ho registrato la prenotazione come nuova.",
      reservationId: String(createResult.id || ""),
      draft: finalDraft,
    });

    const finalAnswer = sanitizeFinalReservationAnswer(
      [
        baseAnswer,
        "",
        buildReservationPostCreateOperationalNotes({
          qrReady: createResult.qrReady,
          manualCustomerConfirmationReady:
            createResult.manualCustomerConfirmationReady,
          notificationRequested: createResult.notificationRequested,
          notificationStage: createResult.notificationStage,
        }),
      ].join("\n"),
    );

    const action: AssistantAction =
      createResult.whatsappUrl && createResult.customerPhone
        ? {
            type: "open_whatsapp",
            url: createResult.whatsappUrl,
            target: "_blank",
          }
        : reservationModuleAction(args.reply, args.effective?.uiContext);

    return buildSimpleReply(
      finalAnswer,
      args.reply,
      {
        reservationId: createResult.id,
        restaurantId,
        sessionId: args.effective?.sessionId ?? args.reply?.meta?.sessionId ?? null,
        autoWhatsApp: !!args.effective?.autoSendWhatsApp,
        reservationSaved: true,
        internalReservationSaved: true,
        qrReady: createResult.qrReady ?? false,
        qrUrl: createResult.qrUrl ?? null,
        qrImageUrl: createResult.qrImageUrl ?? null,
        customerPhone: createResult.customerPhone ?? null,
        whatsappText: createResult.whatsappText ?? null,
        whatsappUrl: createResult.whatsappUrl ?? null,
        whatsappMessageId: createResult.whatsappMessageId ?? null,
        manualCustomerConfirmationReady:
          createResult.manualCustomerConfirmationReady ?? false,
        notificationRequested: createResult.notificationRequested ?? false,
        notificationSent: createResult.notificationSent ?? false,
        notificationStage: createResult.notificationStage ?? "not_requested",
        notificationMethod: createResult.notificationMethod ?? null,
        customerConfirmationPending:
          createResult.notificationStage === "sent" ? false : true,
        customerConfirmationMode:
          createResult.notificationRequested
            ? createResult.notificationStage === "sent"
              ? "provider_sent"
              : createResult.notificationStage === "failed"
                ? "provider_failed_manual_fallback"
                : "auto_requested_pending_verification"
            : createResult.manualCustomerConfirmationReady
              ? "manual_ready"
              : "manual_required",
        reservationPostCreateStage:
          createResult.notificationStage === "sent"
            ? "saved_internal_and_customer_confirmed"
            : createResult.notificationRequested
              ? "saved_internal_provider_pending_or_failed"
              : createResult.manualCustomerConfirmationReady
                ? "saved_internal_manual_confirmation_ready"
                : "saved_internal_pending_customer_confirmation",
        reservationStatus: createResult.reservationStatus ?? null,
        reservationDraftFinal: {
          name: finalDraft.name || "",
          phone: finalDraft.phone || "",
          date: finalDraft.date || "",
          time: finalDraft.time || "",
          pax:
            finalDraft.pax ??
            ((finalDraft.adults ?? 0) + (finalDraft.children ?? 0) || 1),
          area: finalDraft.area || "",
        },
        lastCreatedReservationSummary: buildPostCreateReservationSummary(
          createdReservation,
          finalDraft,
        ),
        postCreateCorrectionReady: true,
        duplicateReservationHandled: true,
        duplicateReservationOverriddenAsNew: true,
        flowSuggested: {
          type: "confirm_reservation_update",
          data: buildPendingUpdateFlowFromReservation({
            reservation: createdReservation,
            restaurantId,
            draft: finalDraft,
          }),
        },
      },
      action,
    );
  }

  return buildSimpleReply(
    "Ho la verifica duplicato ancora aperta. Dimmi solo: nuova prenotazione oppure doppione. Se vuoi puoi anche correggere direttamente i dati, per esempio: non 4 ma 6.",
    args.reply,
    {
      flowSuggested: {
        type: "confirm_reservation_duplicate_create",
        data: {
          ...pending,
          draft: refinementDraft || pending.draft,
        },
      },
    },
    reservationModuleAction(args.reply, args.effective?.uiContext),
  );
}

async function handleConfirmReservationUpdateFlow(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const flow = args.activeFlow;
  if (!isConfirmReservationUpdateFlow(flow)) return null;

  const pending = (flow?.data || null) as PendingReservationUpdateFlow | null;
  const restaurantId = String(args.restaurantId || "").trim();

  if (
    !restaurantId ||
    !pending ||
    !pending.reservationId ||
    !pending.restaurantId ||
    String(pending.restaurantId) !== restaurantId
  ) {
    return buildSimpleReply(
      "Non ho una modifica pendente affidabile da confermare. Dimmi di nuovo quale prenotazione vuoi aggiornare e cosa vuoi cambiare.",
      args.reply,
      { flowSuggested: { type: "none" } },
    );
  }

  if (isAffirmativeUserMessage(args.userMessage)) {
    const updateResult = await updateReservationWithPatch({
      restaurantId,
      reservationId: pending.reservationId,
      patch: pending.requestedChanges,
    });

    if (!updateResult.ok) {
      return buildSimpleReply(
        `⚠️ Ho trovato la prenotazione, ma non sono riuscita ad aggiornarla: ${updateResult.error || "errore sconosciuto"}.`,
        args.reply,
        {
          reservationModifyError: updateResult.error || true,
          flowSuggested: { type: "none" },
        },
      );
    }

    const updatedReservation =
      (await getReservationById({
        restaurantId,
        reservationId: pending.reservationId,
      })) ||
      ({
        ...pending.originalReservation,
        ...pending.requestedChanges,
      } as ReservationRowLite);

    return buildSimpleReply(
      `✅ Prenotazione aggiornata.\n\n${formatReservationLiteForUser(updatedReservation)}`,
      args.reply,
      {
        reservationUpdated: true,
        reservationId: updatedReservation.id,
        lastUpdatedReservationSummary: buildPostCreateReservationSummary(
          updatedReservation,
          pending.patchDraft || null,
        ),
        flowSuggested: { type: "none" },
      },
    );
  }

  if (isNegativeUserMessage(args.userMessage)) {
    return buildSimpleReply(
      "Va bene, non modifico nulla.\n\nDimmi solo il chiarimento utile minimo, per esempio nome, telefono, data oppure la modifica corretta da fare.",
      args.reply,
      {
        reservationUpdateCancelled: true,
        flowSuggested: { type: "none" },
      },
    );
  }

  const refinementDraft = mergeReservationDrafts(
    pending.patchDraft || null,
    args.parsed.reservationDraft
      ? ({ ...args.parsed.reservationDraft } as ReservationDraft)
      : null,
  );

  if (refinementDraft) {
    const recomputed = buildReservationUpdatePatchFromDraft({
      original: pending.originalReservation,
      draft: refinementDraft,
    });

    if (hasReservationUpdatePatch(recomputed.patch)) {
      return buildSimpleReply(
        buildReservationUpdateConfirmationText({
          reservation: pending.originalReservation,
          lines: recomputed.lines,
        }),
        args.reply,
        {
          confirmReservationUpdatePending: true,
          reservationId: pending.reservationId,
          flowSuggested: {
            type: "confirm_reservation_update",
            data: {
              reservationId: pending.reservationId,
              restaurantId: pending.restaurantId,
              originalReservation: pending.originalReservation,
              patchDraft: refinementDraft,
              requestedChanges: recomputed.patch,
              requestedChangeLines: recomputed.lines,
            } satisfies PendingReservationUpdateFlow,
          },
        },
      );
    }
  }

  return buildSimpleReply(
    "Ho la prenotazione pronta per l’aggiornamento, ma mi serve solo una conferma breve: scrivi sì per procedere oppure indicami la correzione giusta.",
    args.reply,
    {
      confirmReservationUpdatePending: true,
      reservationId: pending.reservationId,
      flowSuggested: {
        type: "confirm_reservation_update",
        data: pending,
      },
    },
  );
}

async function handleSelectReservationToModifyFlow(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const flow = args.activeFlow;
  if (!isSelectReservationToModifyFlow(flow)) return null;

  const pending = (flow?.data || null) as PendingReservationSelectionFlow | null;
  const restaurantId = String(args.restaurantId || "").trim();

  if (
    !restaurantId ||
    !pending ||
    !pending.restaurantId ||
    String(pending.restaurantId) !== restaurantId ||
    !Array.isArray(pending.candidates) ||
    !pending.candidates.length
  ) {
    return buildSimpleReply(
      "Non ho più una selezione affidabile aperta. Dimmi di nuovo quale prenotazione vuoi aggiornare e la recupero subito.",
      args.reply,
      { flowSuggested: { type: "none" } },
    );
  }

  const selectionDraft =
    mergeReservationDrafts(
      pending.patchDraft || null,
      args.parsed.reservationDraft
        ? ({ ...args.parsed.reservationDraft } as ReservationDraft)
        : null,
    ) || pending.patchDraft || ({} as ReservationDraft);

  const selectedCandidate = pickCandidateFromSelection({
    message: args.userMessage,
    candidates: pending.candidates,
  });

  if (selectedCandidate) {
    const computedPatch = buildReservationUpdatePatchFromDraft({
      original: selectedCandidate,
      draft: selectionDraft,
    });

    if (!hasReservationUpdatePatch(computedPatch.patch)) {
      return buildSimpleReply(
        `Ho individuato questa prenotazione:\n\n${formatReservationLiteForUser(selectedCandidate)}\n\nDimmi solo cosa vuoi cambiare e poi ti chiedo conferma prima di aggiornarla.`,
        args.reply,
        {
          reservationSelectionResolved: true,
          reservationId: selectedCandidate.id,
          flowSuggested: {
            type: "confirm_reservation_update",
            data: {
              reservationId: selectedCandidate.id,
              restaurantId: pending.restaurantId,
              originalReservation: selectedCandidate,
              patchDraft: selectionDraft,
              requestedChanges: {},
              requestedChangeLines: [],
            } satisfies PendingReservationUpdateFlow,
          },
        },
      );
    }

    return buildSimpleReply(
      buildReservationUpdateConfirmationText({
        reservation: selectedCandidate,
        lines: computedPatch.lines,
      }),
      args.reply,
      {
        reservationSelectionResolved: true,
        confirmReservationUpdatePending: true,
        reservationId: selectedCandidate.id,
        flowSuggested: {
          type: "confirm_reservation_update",
          data: {
            reservationId: selectedCandidate.id,
            restaurantId: pending.restaurantId,
            originalReservation: selectedCandidate,
            patchDraft: selectionDraft,
            requestedChanges: computedPatch.patch,
            requestedChangeLines: computedPatch.lines,
          } satisfies PendingReservationUpdateFlow,
        },
      },
    );
  }

  if (isNegativeUserMessage(args.userMessage)) {
    return buildSimpleReply(
      `Va bene, non tocco nulla per adesso.\n\n${buildReservationCandidateChoiceText(pending.candidates)}\n\nDimmi quale prenotazione vuoi aggiornare, per esempio: "la 1", "la prima", "ultima", "quella col telefono 329...", "quella delle 20" oppure "quella in ristorante".`,
      args.reply,
      {
        reservationModifyAmbiguous: true,
        assistantChoiceCard: buildReservationCandidateSelectionChoiceCard({
          title: "Quale prenotazione vuoi aggiornare?",
          subtitle:
            "Scegli quella giusta. Non modifico nulla finché non è chiara.",
          candidates: pending.candidates,
          actionLabel: "Aggiorna",
        }),
        flowSuggested: {
          type: "select_reservation_to_modify",
          data: {
            ...pending,
            patchDraft: selectionDraft,
          } satisfies PendingReservationSelectionFlow,
        },
      },
    );
  }

  return buildSimpleReply(
    `Qui ne vedo ancora piu di una e non voglio toccare quella sbagliata.\n\n${buildReservationCandidateChoiceText(pending.candidates)}\n\nRispondimi per esempio: "la 1", "la prima", "ultima", "quella col telefono 329...", "quella delle 20" oppure "quella in ristorante".`,
    args.reply,
    {
      reservationModifyAmbiguous: true,
      assistantChoiceCard: buildReservationCandidateSelectionChoiceCard({
        title: "Quale prenotazione vuoi aggiornare?",
        subtitle:
          "Ne ho trovate più di una. Scegli quella corretta e continuo da lì.",
        candidates: pending.candidates,
        actionLabel: "Aggiorna",
      }),
      reservationModifyCandidates: pending.candidates.slice(0, 5).map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone,
        date: r.date,
        time: r.time,
        pax: r.pax,
        area: r.area,
      })),
      flowSuggested: {
        type: "select_reservation_to_modify",
        data: {
          ...pending,
          patchDraft: selectionDraft,
        } satisfies PendingReservationSelectionFlow,
      },
    },
  );
}

async function handleConfirmReservationCancelFlow(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const flow = args.activeFlow;
  if (!isConfirmReservationCancelFlow(flow)) return null;

  const pending = (flow?.data || null) as PendingReservationCancelFlow | null;
  const restaurantId = String(args.restaurantId || "").trim();

  if (
    !restaurantId ||
    !pending ||
    !pending.reservationId ||
    !pending.restaurantId ||
    String(pending.restaurantId) !== restaurantId
  ) {
    return buildSimpleReply(
      "Non ho un annullo pendente affidabile da confermare. Dimmi di nuovo quale prenotazione vuoi annullare.",
      args.reply,
      { flowSuggested: { type: "none" } },
    );
  }

  if (isAffirmativeUserMessage(args.userMessage)) {
    const cancelResult = await cancelReservationById({
      restaurantId,
      reservationId: pending.reservationId,
    });

    if (!cancelResult.ok) {
      return buildSimpleReply(
        `⚠️ Ho trovato la prenotazione, ma non sono riuscita ad annullarla: ${cancelResult.error || "errore sconosciuto"}.`,
        args.reply,
        {
          reservationCancelError: cancelResult.error || true,
          flowSuggested: { type: "none" },
        },
      );
    }

    const cancelledReservation =
      (await getReservationById({
        restaurantId,
        reservationId: pending.reservationId,
      })) ||
      ({
        ...pending.originalReservation,
        status: "cancelled",
      } as ReservationRowLite);

    return buildSimpleReply(
      `✅ Prenotazione annullata.\n\n${formatReservationLiteForUser(cancelledReservation)}`,
      args.reply,
      {
        reservationCancelled: true,
        reservationId: cancelledReservation.id,
        flowSuggested: { type: "none" },
      },
    );
  }

  if (isNegativeUserMessage(args.userMessage)) {
    return buildSimpleReply("Va bene, non annullo nulla.", args.reply, {
      reservationCancelAborted: true,
      flowSuggested: { type: "none" },
    });
  }

  return buildSimpleReply(
    "Ho tutto pronto per annullarla. Mi basta una conferma breve: scrivi sì per procedere oppure no per lasciarla attiva.",
    args.reply,
    {
      confirmReservationCancelPending: true,
      reservationId: pending.reservationId,
      flowSuggested: {
        type: "confirm_reservation_cancel",
        data: pending,
      },
    },
  );
}
async function handleSelectReservationToCancelFlow(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const flow = args.activeFlow;
  if (!isSelectReservationToCancelFlow(flow)) return null;

  const pending = (flow?.data || null) as PendingReservationCancelSelectionFlow | null;
  const restaurantId = String(args.restaurantId || "").trim();

  if (
    !restaurantId ||
    !pending ||
    !pending.restaurantId ||
    String(pending.restaurantId) !== restaurantId ||
    !Array.isArray(pending.candidates) ||
    !pending.candidates.length
  ) {
    return buildSimpleReply(
      "Mi si e persa la selezione giusta. Dimmi di nuovo quale prenotazione vuoi annullare e la recupero subito.",
      args.reply,
      { flowSuggested: { type: "none" } },
    );
  }

  const selectedCandidate = pickCandidateFromSelection({
    message: args.userMessage,
    candidates: pending.candidates,
  });

  if (selectedCandidate) {
    return buildSimpleReply(
      buildReservationCancelConfirmationText({
        reservation: selectedCandidate,
      }),
      args.reply,
      {
        reservationCancelSelectionResolved: true,
        confirmReservationCancelPending: true,
        reservationId: selectedCandidate.id,
        flowSuggested: {
          type: "confirm_reservation_cancel",
          data: {
            reservationId: selectedCandidate.id,
            restaurantId: pending.restaurantId,
            originalReservation: selectedCandidate,
          } satisfies PendingReservationCancelFlow,
        },
      },
    );
  }

  if (isNegativeUserMessage(args.userMessage)) {
    return buildSimpleReply(
      `Va bene, non tocco nulla per adesso.\n\n${buildReservationCandidateChoiceText(pending.candidates)}\n\nDimmi quale prenotazione vuoi annullare, per esempio: "la 1", "la prima", "ultima", "quella col telefono 329...", "quella delle 20" oppure "quella in ristorante".`,
      args.reply,
      {
        reservationCancelAmbiguous: true,
        assistantChoiceCard: buildReservationCandidateSelectionChoiceCard({
          title: "Quale prenotazione vuoi annullare?",
          subtitle:
            "Scegli quella giusta. Non annullo nulla finché non è chiara.",
          candidates: pending.candidates,
          actionLabel: "Annulla",
        }),
        flowSuggested: {
          type: "select_reservation_to_cancel",
          data: pending,
        },
      },
    );
  }

  return buildSimpleReply(
    `Qui ne vedo piu di una e non voglio annullare quella sbagliata.\n\n${buildReservationCandidateChoiceText(pending.candidates)}\n\nRispondimi per esempio: "la 1", "la prima", "ultima", "quella col telefono 329...", "quella delle 20" oppure "quella in ristorante".`,
    args.reply,
    {
      reservationCancelAmbiguous: true,
      assistantChoiceCard: buildReservationCandidateSelectionChoiceCard({
        title: "Quale prenotazione vuoi annullare?",
        subtitle:
          "Ne ho trovate più di una. Scegli quella corretta e poi ti chiedo conferma.",
        candidates: pending.candidates,
        actionLabel: "Annulla",
      }),
      reservationCancelCandidates: pending.candidates.slice(0, 5).map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone,
        date: r.date,
        time: r.time,
        pax: r.pax,
        area: r.area,
      })),
      flowSuggested: {
        type: "select_reservation_to_cancel",
        data: pending,
      },
    },
  );
}
async function startReservationCancelFlow(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) {
    return buildSimpleReply(
      "⚠️ Non riesco ad annullare la prenotazione perché manca il restaurantId.",
      args.reply,
    );
  }

  if (isCustomerComplaintResponseMessage(args.userMessage)) {
    return null;
  }

  if (!args.draft) {
    return buildSimpleReply(
      "Dimmi almeno il nome o il telefono della prenotazione da annullare e proseguo.",
      args.reply,
    );
  }

  const candidates = await findReservationToModify({
    restaurantId,
    draft: args.draft,
    userMessage: args.userMessage,
  });

  if (!candidates.length) {
    return buildSimpleReply(
      "Con questi dati non ne trovo una giusta da annullare. Dimmi almeno nome cliente, data oppure telefono e la recupero subito.",
      args.reply,
      { reservationCancelNotFound: true },
    );
  }

  if (candidates.length > 1) {
    return buildSimpleReply(
      `Ne ho trovate piu di una compatibile.\n\n${buildReservationCandidateChoiceText(candidates)}\n\nDimmi quale vuoi annullare, per esempio: "la 1", "la prima", "ultima", "quella col telefono 329...", "quella delle 20" oppure "quella in ${candidates.find((r) => !!r.area)?.area || "ristorante"}".`,
      args.reply,
      {
        reservationCancelAmbiguous: true,
        assistantChoiceCard: buildReservationCandidateSelectionChoiceCard({
          title: "Quale prenotazione vuoi annullare?",
          subtitle:
            "Ho trovato più prenotazioni compatibili. Scegli quella giusta.",
          candidates,
          actionLabel: "Annulla",
        }),
        reservationCancelCandidates: candidates.slice(0, 5).map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.phone,
          date: r.date,
          time: r.time,
          pax: r.pax,
          area: r.area,
        })),
        flowSuggested: {
          type: "select_reservation_to_cancel",
          data: {
            restaurantId,
            candidates,
            originalUserMessage: args.userMessage,
          } satisfies PendingReservationCancelSelectionFlow,
        },
      },
    );
  }

  const targetReservation = candidates[0];

  return buildSimpleReply(
    buildReservationCancelConfirmationText({
      reservation: targetReservation,
    }),
    args.reply,
    {
      confirmReservationCancelPending: true,
      reservationId: targetReservation.id,
      flowSuggested: {
        type: "confirm_reservation_cancel",
        data: {
          reservationId: targetReservation.id,
          restaurantId,
          originalReservation: targetReservation,
        } satisfies PendingReservationCancelFlow,
      },
    },
  );
}

async function startReservationModifyFlow(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const restaurantId = String(args.restaurantId || "").trim();
  if (!restaurantId) {
    return buildSimpleReply(
      "⚠️ Non riesco a modificare la prenotazione perché manca il restaurantId.",
      args.reply,
    );
  }

  if (isCustomerComplaintResponseMessage(args.userMessage)) {
    return null;
  }

  if (!args.draft) {
    return buildSimpleReply(
      "Dimmi almeno il nome o il telefono della prenotazione da modificare e proseguo.",
      args.reply,
    );
  }

  const candidates = await findReservationToModify({
    restaurantId,
    draft: args.draft,
    userMessage: args.userMessage,
  });

  if (!candidates.length) {
    return buildSimpleReply(
      "Con questi dati non ne trovo una giusta da modificare. Dimmi almeno nome cliente, data oppure telefono e la recupero subito.",
      args.reply,
      { reservationModifyNotFound: true },
    );
  }

  if (candidates.length > 1) {
    return buildSimpleReply(
      `Ne ho trovate piu di una compatibile.\n\n${buildReservationCandidateChoiceText(candidates)}\n\nDimmi quale vuoi aggiornare, per esempio: "la 1", "la prima", "ultima", "quella col telefono 329...", "quella delle 20" oppure "quella in ${candidates.find((r) => !!r.area)?.area || "ristorante"}".`,
      args.reply,
      {
        reservationModifyAmbiguous: true,
        assistantChoiceCard: buildReservationCandidateSelectionChoiceCard({
          title: "Quale prenotazione vuoi aggiornare?",
          subtitle:
            "Ho trovato più prenotazioni compatibili. Scegli quella giusta.",
          candidates,
          actionLabel: "Aggiorna",
        }),
        reservationModifyCandidates: candidates.slice(0, 5).map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.phone,
          date: r.date,
          time: r.time,
          pax: r.pax,
          area: r.area,
        })),
        flowSuggested: {
          type: "select_reservation_to_modify",
          data: {
            restaurantId,
            candidates,
            patchDraft: args.draft,
            originalUserMessage: args.userMessage,
          } satisfies PendingReservationSelectionFlow,
        },
      },
    );
  }

  const targetReservation = candidates[0];
  const computedPatch = buildReservationUpdatePatchFromDraft({
    original: targetReservation,
    draft: args.draft,
  });

  if (!hasReservationUpdatePatch(computedPatch.patch)) {
    return buildSimpleReply(
      `Ho trovato la prenotazione, ma non vedo ancora cosa vuoi cambiare davvero.\n\n${formatReservationLiteForUser(targetReservation)}\n\nDimmi solo la modifica, per esempio: porta i pax a 6, sposta alle 21:30 oppure cambia area.`,
      args.reply,
      { reservationModifyNoEffectiveChanges: true },
    );
  }

  return buildSimpleReply(
    buildReservationUpdateConfirmationText({
      reservation: targetReservation,
      lines: computedPatch.lines,
    }),
    args.reply,
    {
      confirmReservationUpdatePending: true,
      reservationId: targetReservation.id,
      flowSuggested: {
        type: "confirm_reservation_update",
        data: {
          reservationId: targetReservation.id,
          restaurantId,
          originalReservation: targetReservation,
          patchDraft: args.draft,
          requestedChanges: computedPatch.patch,
          requestedChangeLines: computedPatch.lines,
        } satisfies PendingReservationUpdateFlow,
      },
    },
  );
}
async function maybeHandleReservationCreate(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  if (!args.effective?.autoCreateReservations) return null;
  if (!args.draft) return null;

  const restaurantId = args.effective?.restaurantId ?? null;
  const operations = args.operations;

  if (restaurantId) {
    const duplicates = await findPotentialDuplicateReservations({
      restaurantId,
      draft: args.draft,
    });

    if (duplicates.length > 0) {
      const top = duplicates[0];
      return buildSimpleReply(
        `⚠️ Qui ne vedo una molto simile gia segnata.\n\n${formatReservationLiteForUser(top)}\n\nDimmi tu se la vuoi inserire comunque oppure se la trattiamo come doppione.`,
        args.reply,
        {
          duplicateReservationCandidate: {
            id: top.id,
            name: top.name,
            phone: top.phone,
            date: top.date,
            time: top.time,
            pax: top.pax,
            area: top.area,
          },
          flowSuggested: {
            type: "confirm_reservation_duplicate_create",
            data: {
              restaurantId,
              draft: args.draft,
              duplicateCandidate: top,
              originalUserMessage: args.userMessage,
            } satisfies PendingReservationDuplicateCreateFlow,
          },
        },
        reservationModuleAction(args.reply, args.effective?.uiContext),
      );
    }
  }

  const createResult = await createReservationFromDraft({
    draft: args.draft,
    restaurantId,
    autoSendWhatsApp: !!args.effective?.autoSendWhatsApp,
  });

  if (!createResult.ok) {
    if (createResult.missing) {
      if (operations) operations.reservationMissingFields = createResult.missing;

      const currentAnswer = String(args.reply?.answer || "");
      const finalAnswer = currentAnswer
        ? `${currentAnswer}\n\nPer completare la prenotazione mi mancano: ${createResult.missing.join(", ")}.`
        : `Per completare la prenotazione mi mancano: ${createResult.missing.join(", ")}.`;

      return buildSimpleReply(
        finalAnswer,
        args.reply,
        {
          reservationMissingFields: createResult.missing,
        },
        reservationModuleAction(args.reply, args.effective?.uiContext),
      );
    }

    if (createResult.error && operations) {
      operations.errors.push(createResult.error);
    }

    return buildSimpleReply(
      "⚠️ La prenotazione non mi si e chiusa bene. Prima di confermarla al cliente rifacciamo un controllo rapido.",
      args.reply,
      { reservationCreateError: createResult.error || true },
      reservationModuleAction(args.reply, args.effective?.uiContext),
    );
  }

  if (operations && createResult.id) {
    operations.createdReservationId = createResult.id;
  }

  if (operations && createResult.whatsappMessageId) {
    operations.whatsappMessageId = createResult.whatsappMessageId;
  }

  const createdReservation =
    restaurantId && createResult.id
      ? ((await getReservationById({
          restaurantId,
          reservationId: String(createResult.id || ""),
        })) ||
          ({
            id: String(createResult.id || ""),
            name: args.draft.name || "",
            phone: args.draft.phone || "",
            date: normalizeDraftDateValue(args.draft.date),
            time: normalizeDraftTimeValue(args.draft.time),
            pax:
              args.draft.pax ??
              ((args.draft.adults ?? 0) + (args.draft.children ?? 0) || 1),
            area: args.draft.area || "",
            notes: args.draft.notes || "",
          } as ReservationRowLite))
      : ({
          id: String(createResult.id || ""),
          name: args.draft.name || "",
          phone: args.draft.phone || "",
          date: normalizeDraftDateValue(args.draft.date),
          time: normalizeDraftTimeValue(args.draft.time),
          pax:
            args.draft.pax ??
            ((args.draft.adults ?? 0) + (args.draft.children ?? 0) || 1),
          area: args.draft.area || "",
          notes: args.draft.notes || "",
        } as ReservationRowLite);

  const baseAnswer = buildReservationCreatedAnswer({
    baseAnswer: args.reply?.answer,
    reservationId: String(createResult.id || ""),
    draft: args.draft,
  });

  const finalAnswer = sanitizeFinalReservationAnswer(
    [
      baseAnswer,
      "",
      buildReservationPostCreateOperationalNotes({
        qrReady: createResult.qrReady,
        manualCustomerConfirmationReady:
          createResult.manualCustomerConfirmationReady,
        notificationRequested: createResult.notificationRequested,
        notificationStage: createResult.notificationStage,
      }),
    ].join("\n"),
  );

  const action: AssistantAction =
    createResult.whatsappUrl && createResult.customerPhone
      ? {
          type: "open_whatsapp",
          url: createResult.whatsappUrl,
          target: "_blank",
        }
      : reservationModuleAction(args.reply, args.effective?.uiContext);

  return buildSimpleReply(
    finalAnswer,
    args.reply,
    {
      reservationId: createResult.id,
      restaurantId: String(restaurantId || ""),
      sessionId: args.effective?.sessionId ?? args.reply?.meta?.sessionId ?? null,
      autoWhatsApp: !!args.effective?.autoSendWhatsApp,
      reservationSaved: true,
      internalReservationSaved: true,
      qrReady: createResult.qrReady ?? false,
      qrUrl: createResult.qrUrl ?? null,
      qrImageUrl: createResult.qrImageUrl ?? null,
      customerPhone: createResult.customerPhone ?? null,
      whatsappText: createResult.whatsappText ?? null,
      whatsappUrl: createResult.whatsappUrl ?? null,
      whatsappMessageId: createResult.whatsappMessageId ?? null,
      manualCustomerConfirmationReady:
        createResult.manualCustomerConfirmationReady ?? false,
      notificationRequested: createResult.notificationRequested ?? false,
      notificationSent: createResult.notificationSent ?? false,
      notificationStage: createResult.notificationStage ?? "not_requested",
      notificationMethod: createResult.notificationMethod ?? null,
      customerConfirmationPending:
        createResult.notificationStage === "sent" ? false : true,
      customerConfirmationMode:
        createResult.notificationRequested
          ? createResult.notificationStage === "sent"
            ? "provider_sent"
            : createResult.notificationStage === "failed"
              ? "provider_failed_manual_fallback"
              : "auto_requested_pending_verification"
          : createResult.manualCustomerConfirmationReady
            ? "manual_ready"
            : "manual_required",
      reservationPostCreateStage:
        createResult.notificationStage === "sent"
          ? "saved_internal_and_customer_confirmed"
          : createResult.notificationRequested
            ? "saved_internal_provider_pending_or_failed"
            : createResult.manualCustomerConfirmationReady
              ? "saved_internal_manual_confirmation_ready"
              : "saved_internal_pending_customer_confirmation",
      reservationStatus: createResult.reservationStatus ?? null,
      reservationDraftFinal: {
        name: args.draft.name || "",
        phone: normPhone(args.draft.phone),
        date: normalizeDraftDateValue(args.draft.date),
        time: normalizeDraftTimeValue(args.draft.time),
        pax:
          args.draft.pax ??
          ((args.draft.adults ?? 0) + (args.draft.children ?? 0) || 1),
        area: args.draft.area || "",
      },
      lastCreatedReservationSummary: buildPostCreateReservationSummary(
        createdReservation,
        args.draft,
      ),
      postCreateCorrectionReady: true,
      flowSuggested: {
        type: "confirm_reservation_update",
        data: buildPendingUpdateFlowFromReservation({
          reservation: createdReservation,
          restaurantId: String(restaurantId || ""),
          draft: args.draft,
        }),
      },
    },
    action,
  );
}

export async function handleReservationFlows(
  args: HandleFlowsArgs,
): Promise<AssistantReplyLike | null> {
  const flow = args.activeFlow;
  const parsed = args.parsed;
  const userMessage = args.userMessage;

  // Reclamo cliente / risposta da preparare:
  // non va mai consumato da modifica, annullo o selezione prenotazione già aperta.
  if (isCustomerComplaintResponseMessage(userMessage)) {
    return null;
  }

  const duplicateOrAnomalyCheck = await handleReservationDuplicateOrAnomalyCheck(args);
  if (duplicateOrAnomalyCheck) return duplicateOrAnomalyCheck;

  const confirmDuplicateCreate = await handleConfirmDuplicateReservationCreateFlow(args);
  if (confirmDuplicateCreate) return confirmDuplicateCreate;

  const confirmUpdate = await handleConfirmReservationUpdateFlow(args);
  if (confirmUpdate) return confirmUpdate;

  const selectModify = await handleSelectReservationToModifyFlow(args);
  if (selectModify) return selectModify;

  const confirmCancel = await handleConfirmReservationCancelFlow(args);
  if (confirmCancel) return confirmCancel;

  const selectCancel = await handleSelectReservationToCancelFlow(args);
  if (selectCancel) return selectCancel;

  const isCancelIntentNow = isCancellationIntent(parsed, userMessage);

  const hasCreateDraftNow =
    !!parsed.reservationDraft &&
    Object.keys(parsed.reservationDraft || {}).some((key) => {
      const value = (parsed.reservationDraft as Record<string, unknown>)[key];
      if (value === null || value === undefined) return false;
      if (typeof value === "string") return value.trim().length > 0;
      return true;
    });

  const isCreateIntentNow =
    parsed.type === "create_reservation" || hasCreateDraftNow;

  const isModifyIntentNow =
    !isCancelIntentNow &&
    !isCreateIntentNow &&
    isModificationIntent(parsed, userMessage);

  if (isCancelIntentNow) {
    return startReservationCancelFlow(args);
  }

  if (isModifyIntentNow) {
    return startReservationModifyFlow(args);
  }

  if (!flow) {
    return maybeHandleReservationCreate(args);
  }

  return null;
}
