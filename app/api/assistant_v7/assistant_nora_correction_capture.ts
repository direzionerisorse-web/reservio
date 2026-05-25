import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraCorrectionCaptureClassification =
  | "tone_correction"
  | "style_preference"
  | "local_preference"
  | "procedure_preference"
  | "forbidden_phrase"
  | "customer_reply_standard"
  | "event_flow_rule"
  | "service_standard"
  | "session_only_note"
  | "discard_noise";

export type NoraCorrectionCaptureDecision =
  | "session_only"
  | "suggested"
  | "persistent_candidate"
  | "discard_noise";

export type NoraCorrectionCaptureMemoryKind =
  | "nora_style_preference"
  | "nora_local_preference"
  | "nora_procedure_preference"
  | "nora_forbidden_phrase";

export type NoraCorrectionCapture = {
  shouldUse: boolean;
  version: "N.memory.C1";
  classification: NoraCorrectionCaptureClassification;
  decision: NoraCorrectionCaptureDecision;
  memoryKind: NoraCorrectionCaptureMemoryKind | null;
  confidence: "high" | "medium" | "low" | "off";
  reason: string;
  title: string | null;
  summary: string | null;
  details: string | null;
  extractedPreference: string | null;
  blockedRegulated: boolean;
  needsOwnerConfirmation: boolean;
  promptBlock: string;
  facts: string[];
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function compactText(value: unknown, max = 260) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length <= max ? text : text.slice(0, Math.max(0, max - 1)).trim();
}

function includesAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function hasRegulatedMemoryRisk(text: string) {
  return includesAny(text, [
    "ccnl",
    "contratto",
    "busta paga",
    "contributi",
    "privacy",
    "gdpr",
    "fiscale",
    "fattura",
    "iva",
    "haccp",
    "allergene",
    "allergeni",
    "food cost",
    "margine",
    "prezzo",
    "prezzi",
    "norma",
    "legge",
    "legale",
  ]);
}

function hasCorrectionSignal(text: string) {
  if (!text) return false;

  return (
    /\b(no|non|mai)\b/.test(text) &&
      includesAny(text, [
        "dire",
        "parlare",
        "scrivere",
        "usare",
        "aprire con",
        "cosi",
        "così",
      ]) ||
    includesAny(text, [
      "da ora in poi",
      "ricordati che",
      "salvala come regola",
      "salvalo come regola",
      "questa cosa salvala",
      "questa regola salvala",
      "da noi",
      "nel nostro locale",
      "per le feste",
      "quando rispondi ai clienti",
      "non usare termini tecnici",
      "troppo freddo",
      "troppo tecnico",
      "troppo formale",
      "troppo secco",
      "siamo piu empatici",
      "sii piu empatica",
      "sii piu caldo",
      "sii piu umana",
    ])
  );
}

function classify(text: string): NoraCorrectionCaptureClassification {
  if (!text || !hasCorrectionSignal(text)) return "discard_noise";

  if (
    includesAny(text, [
      "non dire",
      "non usare",
      "non aprire con",
      "non iniziare con",
      "evita di dire",
      "evita termini",
      "termini tecnici",
    ])
  ) {
    return "forbidden_phrase";
  }

  if (
    includesAny(text, [
      "quando rispondi ai clienti",
      "messaggio al cliente",
      "risposta al cliente",
      "scrivi ai clienti",
      "clienti sii",
    ])
  ) {
    return "customer_reply_standard";
  }

  if (includesAny(text, ["per le feste", "evento", "eventi", "banchetto"])) {
    return "event_flow_rule";
  }

  if (
    includesAny(text, [
      "standard di servizio",
      "standard sala",
      "mise en place",
      "accoglienza",
      "servizio facciamo",
    ])
  ) {
    return "service_standard";
  }

  if (
    includesAny(text, [
      "da ora in poi fai",
      "prima chiedi",
      "prima chiedere",
      "si fa cosi",
      "facciamo cosi",
      "procedura",
    ])
  ) {
    return "procedure_preference";
  }

  if (
    includesAny(text, [
      "da noi",
      "nel nostro locale",
      "ricordati che da noi",
      "nostro standard",
      "facciamo sempre",
      "non facciamo mai",
    ])
  ) {
    return "local_preference";
  }

  if (
    includesAny(text, [
      "troppo freddo",
      "troppo tecnico",
      "troppo formale",
      "troppo secco",
      "piu empatica",
      "piu caldo",
      "piu umana",
      "non parlare cosi",
    ])
  ) {
    return "tone_correction";
  }

  if (
    includesAny(text, [
      "preferisco",
      "preferiamo",
      "stile",
      "tono",
      "parla",
      "scrivi",
    ])
  ) {
    return "style_preference";
  }

  return "session_only_note";
}

function hasExplicitPersistenceIntent(text: string) {
  return includesAny(text, [
    "da ora in poi",
    "ricordati",
    "salva",
    "salvala",
    "salvalo",
    "come regola",
    "sempre",
    "mai",
    "da noi",
    "nel nostro locale",
  ]);
}

function isAmbiguousCorrection(text: string, classification: NoraCorrectionCaptureClassification) {
  if (classification === "discard_noise") return true;
  if (classification === "tone_correction" && text.length < 34) return true;
  if (includesAny(text, ["non dire cosi", "non parlare cosi", "no cosi no"])) {
    return true;
  }
  return false;
}

function memoryKindFor(
  classification: NoraCorrectionCaptureClassification,
): NoraCorrectionCaptureMemoryKind | null {
  switch (classification) {
    case "forbidden_phrase":
      return "nora_forbidden_phrase";
    case "local_preference":
    case "service_standard":
      return "nora_local_preference";
    case "procedure_preference":
    case "event_flow_rule":
      return "nora_procedure_preference";
    case "tone_correction":
    case "style_preference":
    case "customer_reply_standard":
      return "nora_style_preference";
    default:
      return null;
  }
}

function titleFor(classification: NoraCorrectionCaptureClassification) {
  switch (classification) {
    case "tone_correction":
      return "Correzione tono Nora";
    case "style_preference":
      return "Preferenza stile Nora";
    case "local_preference":
      return "Preferenza del locale";
    case "procedure_preference":
      return "Preferenza di procedura";
    case "forbidden_phrase":
      return "Frase o stile da evitare";
    case "customer_reply_standard":
      return "Standard risposta cliente";
    case "event_flow_rule":
      return "Regola flusso eventi";
    case "service_standard":
      return "Standard di servizio";
    case "session_only_note":
      return "Nota valida in questa conversazione";
    case "discard_noise":
    default:
      return null;
  }
}

function extractPreference(userMessage: string) {
  const compact = compactText(userMessage, 360);
  const withoutNora = compact.replace(/^nora[:,]?\s*/i, "").trim();
  return withoutNora || null;
}

function decisionFor(args: {
  text: string;
  classification: NoraCorrectionCaptureClassification;
  blockedRegulated: boolean;
}) {
  if (args.classification === "discard_noise") {
    return {
      decision: "discard_noise" as const,
      confidence: "off" as const,
      reason: "no_clear_owner_correction",
    };
  }

  if (args.blockedRegulated) {
    return {
      decision: "suggested" as const,
      confidence: "low" as const,
      reason: "regulated_or_numeric_memory_needs_review",
    };
  }

  if (isAmbiguousCorrection(args.text, args.classification)) {
    return {
      decision: "session_only" as const,
      confidence: "low" as const,
      reason: "correction_is_ambiguous_or_only_tonal",
    };
  }

  if (
    hasExplicitPersistenceIntent(args.text) ||
    args.classification === "forbidden_phrase" ||
    args.classification === "customer_reply_standard" ||
    args.classification === "event_flow_rule"
  ) {
    return {
      decision: "persistent_candidate" as const,
      confidence: "high" as const,
      reason: "clear_owner_preference_allowed",
    };
  }

  if (
    args.classification === "style_preference" ||
    args.classification === "procedure_preference" ||
    args.classification === "local_preference"
  ) {
    return {
      decision: "persistent_candidate" as const,
      confidence: "medium" as const,
      reason: "clear_preference_without_explicit_save",
    };
  }

  return {
    decision: "session_only" as const,
    confidence: "low" as const,
    reason: "use_in_current_turn_only",
  };
}

function buildPromptBlock(capture: Omit<NoraCorrectionCapture, "promptBlock">) {
  if (!capture.shouldUse) return "";

  return [
    "NORA_CORRECTION_CAPTURE_V1",
    "- Scopo: capire se il titolare sta correggendo il modo in cui Nora parla o lavora.",
    `- classification: ${capture.classification}`,
    `- decision: ${capture.decision}`,
    `- memory_kind: ${capture.memoryKind || "none"}`,
    `- confidence: ${capture.confidence}`,
    `- reason: ${capture.reason}`,
    `- blocked_regulated: ${capture.blockedRegulated ? "yes" : "no"}`,
    capture.extractedPreference
      ? `- preference: ${capture.extractedPreference}`
      : "",
    "- Se decision=session_only: applica la correzione adesso, ma non dire che la ricorderai.",
    "- Se decision=suggested: trattala come proposta da chiarire, non come regola salvata.",
    "- Se decision=persistent_candidate: puoi tenerne conto, ma dire 'salvato/ricordato' solo dopo conferma reale del sistema.",
    "- Non salvare norme, privacy, HACCP legale, CCNL, fiscalita, allergeni, prezzi o food cost come regole libere.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildNoraCorrectionCapture(args: {
  restaurantId?: string | null;
  userMessage?: string | null;
  uiContext?: AssistantUiContext | null;
}): NoraCorrectionCapture {
  const restaurantId = compactText(args.restaurantId, 120);
  const rawMessage = String(args.userMessage || "").trim();
  const text = normalizeText(rawMessage);

  const classification = classify(text);
  const blockedRegulated = hasRegulatedMemoryRisk(text);
  const resolved = decisionFor({ text, classification, blockedRegulated });
  const memoryKind =
    resolved.decision === "persistent_candidate"
      ? memoryKindFor(classification)
      : null;
  const extractedPreference = extractPreference(rawMessage);
  const shouldUse =
    !!restaurantId &&
    classification !== "discard_noise" &&
    resolved.decision !== "discard_noise";

  const title = shouldUse ? titleFor(classification) : null;
  const summary = shouldUse ? compactText(extractedPreference, 220) || null : null;
  const details = shouldUse
    ? [
        `Classificazione: ${classification}`,
        `Decisione memoria: ${resolved.decision}`,
        `Preferenza: ${extractedPreference || "-"}`,
        args.uiContext?.moduleKey
          ? `Modulo: ${compactText(args.uiContext.moduleKey, 80)}`
          : "",
        args.uiContext?.pageKey
          ? `Pagina: ${compactText(args.uiContext.pageKey, 80)}`
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    : null;

  const withoutPrompt: Omit<NoraCorrectionCapture, "promptBlock"> = {
    shouldUse,
    version: "N.memory.C1",
    classification,
    decision: resolved.decision,
    memoryKind,
    confidence: resolved.confidence,
    reason: !restaurantId ? "missing_restaurant_id" : resolved.reason,
    title,
    summary,
    details,
    extractedPreference,
    blockedRegulated,
    needsOwnerConfirmation:
      resolved.decision === "suggested" || blockedRegulated,
    facts: [
      `nora_correction_capture=${shouldUse ? "yes" : "no"}`,
      `nora_correction_classification=${classification}`,
      `nora_correction_decision=${resolved.decision}`,
      `nora_correction_reason=${!restaurantId ? "missing_restaurant_id" : resolved.reason}`,
      memoryKind ? `nora_correction_memory_kind=${memoryKind}` : "",
      blockedRegulated ? "nora_correction_blocked_regulated=yes" : "",
    ].filter(Boolean),
  };

  return {
    ...withoutPrompt,
    promptBlock: buildPromptBlock(withoutPrompt),
  };
}
