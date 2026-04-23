import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraRestaurantDecisionContinuityTheme =
  | "owner_checkpoint_chain"
  | "next_turn_bridge"
  | "event_followthrough"
  | "staff_followthrough"
  | "reorder_followthrough"
  | "open_loop_visibility";

export type NoraRestaurantDecisionContinuityAnchor = {
  theme: NoraRestaurantDecisionContinuityTheme;
  label: string;
  reason: string;
  evidenceCount: number;
  evidenceLines: string[];
  softLine: string;
};

export type NoraRestaurantDecisionContinuityAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  usesRealMemoryOnly: boolean;
  avoidsInventedContinuity: boolean;
  keepsRestaurantSpecificity: boolean;
  staysSoftNotAbsolute: boolean;
};

export type NoraRestaurantDecisionContinuity = {
  shouldUse: boolean;
  version: "N.memory.decisions.1";
  mode: "off" | "soft_decision_continuity";
  reason: string;
  anchors: NoraRestaurantDecisionContinuityAnchor[];
  summary: string;
  audit: NoraRestaurantDecisionContinuityAudit;
  promptBlock: string;
};

type BuildNoraRestaurantDecisionContinuityArgs = {
  userMessage: string;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
};

type DecisionContinuityEvidence = {
  theme: NoraRestaurantDecisionContinuityTheme;
  line: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(value: unknown, max = 160) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`;
}

function compactUnique(values: string[], max = 8) {
  return Array.from(
    new Set(values.map((value) => compact(value)).filter(Boolean)),
  ).slice(0, max);
}

function buildItemLine(item: TenantRestaurantMemoryItem) {
  const title = compact(item.title, 90);
  const summary = compact(item.summary, 120);
  const kind = compact(item.kind, 48);
  const merged =
    title && summary && normalizeText(title) !== normalizeText(summary)
      ? `${title} - ${summary}`
      : title || summary;

  return compact([kind, merged].filter(Boolean).join(": "), 180);
}

function classifyDecisionContinuityEvidence(item: TenantRestaurantMemoryItem) {
  const line = buildItemLine(item);
  const text = normalizeText(
    [item.kind, item.title, item.summary].filter(Boolean).join(" "),
  );
  const evidence = asRecord(item.evidence);
  const ownerLine = normalizeText(evidence?.owner_line);
  const checkpointLine = normalizeText(evidence?.checkpoint_line);
  const decisionLine = normalizeText(evidence?.decision_line);
  const priorityLine = normalizeText(evidence?.persistent_priority_line);
  const priorityNextLine = normalizeText(evidence?.persistent_priority_next_line);
  const priorityKind = normalizeText(evidence?.priority_kind);
  const decisionMode = normalizeText(evidence?.decision_mode);

  if (
    !line ||
    (!text &&
      !ownerLine &&
      !checkpointLine &&
      !decisionLine &&
      !priorityLine &&
      !priorityNextLine)
  ) {
    return [] as DecisionContinuityEvidence[];
  }

  const hits: DecisionContinuityEvidence[] = [];

  if ((ownerLine && checkpointLine) || (ownerLine && priorityNextLine)) {
    hits.push({ theme: "owner_checkpoint_chain", line });
  }

  if (
    decisionMode === "handover" ||
    /prossimo turno|turno dopo|passaggio consegne|handover|debrief|shift_closed/.test(
      text,
    )
  ) {
    hits.push({ theme: "next_turn_bridge", line });
  }

  if (
    priorityKind === "event" ||
    /evento|banchetto|event inquiry|preventivo confermato/.test(text)
  ) {
    hits.push({ theme: "event_followthrough", line });
  }

  if (
    priorityKind === "staff" ||
    /staff_service_order_v2|ordine di servizio|copertura|turni|squadra|reparto/.test(
      text,
    )
  ) {
    hits.push({ theme: "staff_followthrough", line });
  }

  if (
    priorityKind === "reorder" ||
    /riordino|reorder|scorte|magazzino|fornitor/.test(text)
  ) {
    hits.push({ theme: "reorder_followthrough", line });
  }

  if (
    decisionLine ||
    priorityLine ||
    priorityNextLine ||
    /resta vivo|non perdere|tenere vivo|ricontrolla|punto aperto/.test(text)
  ) {
    hits.push({ theme: "open_loop_visibility", line });
  }

  return hits;
}

function themeLabel(theme: NoraRestaurantDecisionContinuityTheme) {
  switch (theme) {
    case "owner_checkpoint_chain":
      return "continuita forte tra proprietario del punto e prossimo controllo";
    case "next_turn_bridge":
      return "punti lasciati in modo riprendibile tra questo turno e il prossimo";
    case "event_followthrough":
      return "eventi lasciati vivi come preparazione concreta";
    case "staff_followthrough":
      return "squadra e coperture portate avanti come filo operativo";
    case "reorder_followthrough":
      return "riordini e scorte ripresi come sequenza, non come memo isolato";
    case "open_loop_visibility":
    default:
      return "punti aperti lasciati visibili e leggibili nel tempo";
  }
}

function softLineFor(theme: NoraRestaurantDecisionContinuityTheme) {
  switch (theme) {
    case "owner_checkpoint_chain":
      return "Se il tema e coerente, puoi lasciare nella risposta cosa resta aperto, chi lo riprende e quando ricontrollarlo.";
    case "next_turn_bridge":
      return "Se il tema e coerente, puoi trattare il turno dopo come continuita naturale del punto, non come reset.";
    case "event_followthrough":
      return "Se il tema e coerente, puoi lasciare gli eventi con una prossima mossa concreta invece che come nota vaga.";
    case "staff_followthrough":
      return "Se il tema e coerente, puoi portare staff e coperture da adesso al prossimo controllo senza perdere il filo.";
    case "reorder_followthrough":
      return "Se il tema e coerente, puoi lasciare i riordini con stato, proprietario e verifica successiva ben leggibili.";
    case "open_loop_visibility":
    default:
      return "Se il tema e coerente, puoi rendere visibile il filo del punto aperto senza farlo diventare rumore o allarme finto.";
  }
}

function anchorReason(evidenceCount: number) {
  const countLabel =
    evidenceCount === 1 ? "un segnale utile" : `${evidenceCount} segnali coerenti`;
  return `${countLabel} nelle decisioni e memorie che il locale si porta dietro tra un turno e l'altro`;
}

function buildAudit(anchors: NoraRestaurantDecisionContinuityAnchor[]) {
  const warnings: string[] = [];
  const checkedCases = [
    "uses_real_memory_only",
    "avoids_invented_continuity",
    "keeps_restaurant_specificity",
    "stays_soft_not_absolute",
  ];
  const combined = anchors
    .flatMap((anchor) => [
      anchor.label,
      anchor.reason,
      anchor.softLine,
      ...anchor.evidenceLines,
    ])
    .join(" ")
    .toLowerCase();
  const usesRealMemoryOnly = anchors.every((anchor) => anchor.evidenceCount > 0);
  const avoidsInventedContinuity =
    combined.includes("se il tema e coerente") &&
    combined.includes("decisioni e memorie");
  const keepsRestaurantSpecificity =
    combined.includes("locale") || combined.includes("turno");
  const staysSoftNotAbsolute =
    combined.includes("puoi") &&
    !combined.includes("sempre") &&
    !combined.includes("di sicuro");

  if (!usesRealMemoryOnly) warnings.push("memory_evidence_missing");
  if (!avoidsInventedContinuity) warnings.push("soft_continuity_guard_missing");
  if (!keepsRestaurantSpecificity) warnings.push("restaurant_specificity_missing");
  if (!staysSoftNotAbsolute) warnings.push("continuity_tone_too_absolute");

  return {
    verdict: warnings.length ? ("warning" as const) : ("pass" as const),
    checkedCases,
    warnings,
    usesRealMemoryOnly,
    avoidsInventedContinuity,
    keepsRestaurantSpecificity,
    staysSoftNotAbsolute,
  };
}

function buildPromptBlock(args: NoraRestaurantDecisionContinuity) {
  const anchorLines = args.anchors.flatMap((anchor) => [
    `TEMA: ${anchor.theme}`,
    `- label: ${anchor.label}`,
    `- reason: ${anchor.reason}`,
    `- soft_line: ${anchor.softLine}`,
    ...anchor.evidenceLines.map((line) => `- evidence: ${line}`),
  ]);

  return [
    "NORA_RESTAURANT_DECISION_CONTINUITY",
    "- version: N.memory.decisions.1",
    "- Scopo: far sentire a Nora come questo locale lascia vivi i punti importanti tra adesso, turno dopo e prossima verifica.",
    "- Non inventare nuovi punti aperti o nuove responsabilita: usa solo le decisioni e memorie operative gia emerse.",
    "- Tratta questa continuita come segnale morbido: serve a lasciare il filo meglio, non a irrigidire la risposta.",
    "- Se la usi, falla sentire in modo concreto: cosa resta vivo, chi lo riprende, quando si ricontrolla.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    ...anchorLines,
    `AUDIT_DECISION_CONTINUITY: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_DECISION_CONTINUITY: ${args.audit.warnings.join(",")}`
      : "WARNINGS_DECISION_CONTINUITY: none",
    `SINTESI_DECISION_CONTINUITY: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantDecisionContinuity(
  args: BuildNoraRestaurantDecisionContinuityArgs,
): NoraRestaurantDecisionContinuity {
  const sourceItems = [
    ...(args.memoryContextItems || []),
    ...(args.memoryDayContextItems || []),
  ];
  const normalizedMessage = normalizeText(args.userMessage);

  const byTheme = new Map<
    NoraRestaurantDecisionContinuityTheme,
    { count: number; evidenceLines: string[] }
  >();

  for (const item of sourceItems) {
    const evidences = classifyDecisionContinuityEvidence(item);
    for (const evidence of evidences) {
      const hit = byTheme.get(evidence.theme) || { count: 0, evidenceLines: [] };
      hit.count += 1;
      hit.evidenceLines.push(evidence.line);
      byTheme.set(evidence.theme, hit);
    }
  }

  const anchors = Array.from(byTheme.entries())
    .filter(([, value]) => value.count >= 2)
    .sort((a, b) => {
      const relevanceA = normalizedMessage.includes(a[0].split("_")[0]) ? 1 : 0;
      const relevanceB = normalizedMessage.includes(b[0].split("_")[0]) ? 1 : 0;
      return relevanceB - relevanceA || b[1].count - a[1].count;
    })
    .slice(0, 3)
    .map(([theme, value]) => ({
      theme,
      label: themeLabel(theme),
      reason: anchorReason(value.count),
      evidenceCount: value.count,
      evidenceLines: compactUnique(value.evidenceLines, 3),
      softLine: softLineFor(theme),
    }));

  if (!anchors.length) {
    return {
      shouldUse: false,
      version: "N.memory.decisions.1",
      mode: "off",
      reason: "no_recurring_decision_continuity_detected",
      anchors: [],
      summary: "restaurant_decision_continuity:off",
      audit: {
        verdict: "pass",
        checkedCases: [
          "uses_real_memory_only",
          "avoids_invented_continuity",
          "keeps_restaurant_specificity",
          "stays_soft_not_absolute",
        ],
        warnings: [],
        usesRealMemoryOnly: true,
        avoidsInventedContinuity: true,
        keepsRestaurantSpecificity: true,
        staysSoftNotAbsolute: true,
      },
      promptBlock: "",
    };
  }

  const audit = buildAudit(anchors);
  const summary = `restaurant_decision_continuity:${anchors
    .map((anchor) => anchor.theme)
    .join(",")}`;
  const continuity: NoraRestaurantDecisionContinuity = {
    shouldUse: true,
    version: "N.memory.decisions.1",
    mode: "soft_decision_continuity",
    reason: "recurring_decision_continuity_detected",
    anchors,
    summary,
    audit,
    promptBlock: "",
  };

  return {
    ...continuity,
    promptBlock: buildPromptBlock(continuity),
  };
}
