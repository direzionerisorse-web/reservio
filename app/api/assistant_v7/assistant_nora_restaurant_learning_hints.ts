import type { NoraRestaurantDecisionContinuity } from "./assistant_nora_restaurant_decision_continuity";
import type { NoraRestaurantOperatingPreferences } from "./assistant_nora_restaurant_operating_preferences";
import type { NoraRestaurantWorkingMemory } from "./assistant_nora_restaurant_working_memory";
import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraRestaurantLearningHintTheme =
  | "owner_and_checkpoint"
  | "service_order_first"
  | "reorders_visible"
  | "events_need_runway"
  | "haccp_needs_fast_closure"
  | "close_with_evidence"
  | "watch_before_it_slips"
  | "handover_after_action";

export type NoraRestaurantLearningHint = {
  theme: NoraRestaurantLearningHintTheme;
  label: string;
  reason: string;
  hintLine: string;
};

export type NoraRestaurantLearningHintsAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  usesExistingSignalsOnly: boolean;
  avoidsFakeLearning: boolean;
  keepsHintsSoft: boolean;
  staysRestaurantSpecific: boolean;
};

export type NoraRestaurantOutcomeLearningAction =
  | "none"
  | "close_with_evidence"
  | "put_under_watch"
  | "handover_cleanly";

export type NoraRestaurantLearningHints = {
  shouldUse: boolean;
  version: "N.learning.soft.1" | "N.learning.outcome.1";
  mode: "off" | "soft_learning_hints" | "outcome_learning_hints";
  reason: string;
  outcomeAction: NoraRestaurantOutcomeLearningAction;
  outcomeActionLine: string;
  hints: NoraRestaurantLearningHint[];
  summary: string;
  audit: NoraRestaurantLearningHintsAudit;
  promptBlock: string;
};

type OutcomeEvidenceTheme =
  | "closed_with_checkpoint"
  | "reopened_or_stalled"
  | "handover_after_done";

type OutcomeEvidence = {
  theme: OutcomeEvidenceTheme;
  line: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function compact(value: unknown, max = 160) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`;
}

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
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
  const date =
    typeof item.service_date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
      ? item.service_date
      : "";
  const merged =
    title && summary && normalizeText(title) !== normalizeText(summary)
      ? `${title} - ${summary}`
      : title || summary;

  return compact([kind, date, merged].filter(Boolean).join(": "), 190);
}

function classifyOutcomeEvidence(item: TenantRestaurantMemoryItem) {
  const line = buildItemLine(item);
  const evidence = asRecord(item.evidence);
  const text = normalizeText(
    [
      item.kind,
      item.title,
      item.summary,
      evidence?.decision_line,
      evidence?.owner_line,
      evidence?.checkpoint_line,
      evidence?.persistent_priority_line,
      evidence?.persistent_priority_next_line,
      evidence?.candidate_reason,
    ]
      .filter(Boolean)
      .join(" "),
  );
  if (!line || !text) return [] as OutcomeEvidence[];

  const hasOwnerOrCheckpoint =
    !!normalizeText(evidence?.owner_line) ||
    !!normalizeText(evidence?.checkpoint_line) ||
    /responsabile|chi lo riprende|chi segue|checkpoint|ricontroll|verifica/.test(
      text,
    );
  const looksClosed =
    /chius[oa]|chiuso|risolt[oa]|completat[oa]|fatto|verificat[oa]|confermat[oa]|archiviat[oa]|presente|ok\b/.test(
      text,
    );
  const looksReopenedOrStalled =
    /ancora aperto|non chius[oa]|resta aperto|rimasto aperto|blocc|stallo|ritard|manca|scadut|fuori range|non venuto|alert|criticita|ricontrollare/.test(
      text,
    );
  const looksHandover =
    /passaggio consegne|handover|debrief|prossimo turno|turno dopo|shift_closed/.test(
      text,
    );

  const hits: OutcomeEvidence[] = [];
  if (looksClosed && hasOwnerOrCheckpoint) {
    hits.push({ theme: "closed_with_checkpoint", line });
  }
  if (looksReopenedOrStalled) {
    hits.push({ theme: "reopened_or_stalled", line });
  }
  if (looksClosed && looksHandover) {
    hits.push({ theme: "handover_after_done", line });
  }

  return hits;
}

function buildAudit(hints: NoraRestaurantLearningHint[]) {
  const checkedCases = [
    "uses_existing_signals_only",
    "avoids_fake_learning",
    "keeps_hints_soft",
    "stays_restaurant_specific",
  ];
  const combined = hints
    .flatMap((hint) => [hint.label, hint.reason, hint.hintLine])
    .join(" ")
    .toLowerCase();

  const usesExistingSignalsOnly = hints.every((hint) =>
    hint.reason.includes("segnali"),
  );
  const avoidsFakeLearning =
    !combined.includes("sempre") && !combined.includes("regola fissa");
  const keepsHintsSoft =
    combined.includes("tende") ||
    combined.includes("sembra aiutare") ||
    combined.includes("lavora meglio");
  const staysRestaurantSpecific =
    combined.includes("locale") || combined.includes("ristorante");

  const warnings: string[] = [];
  if (!usesExistingSignalsOnly) warnings.push("learning_not_grounded_on_existing_signals");
  if (!avoidsFakeLearning) warnings.push("learning_too_absolute");
  if (!keepsHintsSoft) warnings.push("learning_not_soft_enough");
  if (!staysRestaurantSpecific) warnings.push("learning_not_restaurant_specific");

  return {
    verdict: warnings.length ? ("warning" as const) : ("pass" as const),
    checkedCases,
    warnings,
    usesExistingSignalsOnly,
    avoidsFakeLearning,
    keepsHintsSoft,
    staysRestaurantSpecific,
  };
}

function buildPromptBlock(args: NoraRestaurantLearningHints) {
  return [
    "NORA_RESTAURANT_LEARNING_HINTS",
    `- version: ${args.version}`,
    "- Scopo: dare a Nora piccoli segnali su cosa tende a funzionare in questo locale, usando solo memoria, continuita ed esiti operativi gia presenti.",
    "- Non chiamarlo apprendimento all'utente e non presentarlo come verita assoluta.",
    "- Usa questi hint solo se aiutano a scegliere meglio la prossima mossa o a lasciare il punto in modo piu utile.",
    "- Se un hint nasce da esiti gia visibili, usalo per capire se conviene chiudere con evidenza, presidiare prima che scivoli, o lasciare consegna pulita.",
    "- Se il live del momento dice altro, il presente resta davanti.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    `- outcome_action: ${args.outcomeAction}`,
    args.outcomeActionLine
      ? `- outcome_action_line: ${args.outcomeActionLine}`
      : "- outcome_action_line: none",
    ...args.hints.flatMap((hint) => [
      `TEMA: ${hint.theme}`,
      `- label: ${hint.label}`,
      `- reason: ${hint.reason}`,
      `- hint_line: ${hint.hintLine}`,
    ]),
    `AUDIT_LEARNING_HINTS: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_LEARNING_HINTS: ${args.audit.warnings.join(",")}`
      : "WARNINGS_LEARNING_HINTS: none",
    `SINTESI_LEARNING_HINTS: ${args.summary}`,
  ].join("\n");
}

function resolveOutcomeAction(
  hints: NoraRestaurantLearningHint[],
): {
  outcomeAction: NoraRestaurantOutcomeLearningAction;
  outcomeActionLine: string;
} {
  const themes = new Set(hints.map((hint) => hint.theme));

  if (themes.has("watch_before_it_slips")) {
    return {
      outcomeAction: "put_under_watch",
      outcomeActionLine:
        "Se il punto non e chiuso, Nora deve metterlo sotto presidio con proprietario e prossimo controllo, invece di lasciarlo come promemoria vago.",
    };
  }

  if (themes.has("handover_after_action")) {
    return {
      outcomeAction: "handover_cleanly",
      outcomeActionLine:
        "Se il punto passa al turno dopo, Nora deve separare cosa e gia stato fatto, cosa resta vivo e quando va ricontrollato.",
    };
  }

  if (themes.has("close_with_evidence")) {
    return {
      outcomeAction: "close_with_evidence",
      outcomeActionLine:
        "Se il punto viene chiuso, Nora deve lasciare una chiusura breve con evidenza leggibile e controllo successivo solo se serve.",
    };
  }

  return {
    outcomeAction: "none",
    outcomeActionLine: "",
  };
}

export function buildNoraRestaurantLearningHints(args: {
  workingMemory: NoraRestaurantWorkingMemory;
  operatingPreferences: NoraRestaurantOperatingPreferences;
  decisionContinuity: NoraRestaurantDecisionContinuity;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
}): NoraRestaurantLearningHints {
  const hints: NoraRestaurantLearningHint[] = [];

  const hasOwnerPreference = args.operatingPreferences.anchors.some(
    (anchor) =>
      anchor.theme === "clear_owner" || anchor.theme === "checkpoint_discipline",
  );
  const hasOwnerContinuity = args.decisionContinuity.anchors.some(
    (anchor) =>
      anchor.theme === "owner_checkpoint_chain" ||
      anchor.theme === "open_loop_visibility",
  );
  if (hasOwnerPreference && hasOwnerContinuity) {
    hints.push({
      theme: "owner_and_checkpoint",
      label: "qui funziona meglio quando il punto ha proprietario e ricontrollo chiari",
      reason:
        "segnali coerenti tra preferenze operative e continuita delle decisioni del locale",
      hintLine:
        "Se devi chiudere o lasciare vivo un punto, questo locale sembra lavorare meglio quando dici subito chi lo riprende e quando si ricontrolla.",
    });
  }

  const hasServicePressure = args.workingMemory.anchors.some(
    (anchor) => anchor.theme === "service_pressure" || anchor.theme === "staff_coverage",
  );
  const hasStaffDiscipline = args.operatingPreferences.anchors.some(
    (anchor) => anchor.theme === "staff_coverage_discipline",
  );
  if (hasServicePressure && hasStaffDiscipline) {
    hints.push({
      theme: "service_order_first",
      label: "qui il servizio tiene meglio quando la squadra viene ordinata subito",
      reason:
        "segnali coerenti tra pressione del turno e preferenze ricorrenti su coperture e squadra",
      hintLine:
        "Quando il turno stringe, questo ristorante sembra reggere meglio se prima rimette in asse squadra e coperture, poi allarga il resto.",
    });
  }

  const hasReorderWorkingMemory = args.workingMemory.anchors.some(
    (anchor) => anchor.theme === "reorder_discipline",
  );
  const hasReorderContinuity = args.decisionContinuity.anchors.some(
    (anchor) => anchor.theme === "reorder_followthrough",
  );
  if (hasReorderWorkingMemory && hasReorderContinuity) {
    hints.push({
      theme: "reorders_visible",
      label: "qui i riordini lavorano meglio se restano visibili",
      reason:
        "segnali coerenti tra memoria del locale e continuita sui riordini lasciati aperti",
      hintLine:
        "Su riordini e scorte questo locale sembra lavorare meglio quando stato, proprietario e prossima verifica restano davanti e non in coda.",
    });
  }

  const hasEventWorkingMemory = args.workingMemory.anchors.some(
    (anchor) => anchor.theme === "event_cadence",
  );
  const hasEventContinuity = args.decisionContinuity.anchors.some(
    (anchor) => anchor.theme === "event_followthrough",
  );
  if (hasEventWorkingMemory && hasEventContinuity) {
    hints.push({
      theme: "events_need_runway",
      label: "qui gli eventi tengono meglio se partono prima di diventare corsa",
      reason:
        "segnali coerenti tra memoria eventi del locale e continuita sulle preparazioni lasciate vive",
      hintLine:
        "Sugli eventi questo ristorante sembra lavorare meglio quando lasci una preparazione concreta e anticipata, non una nota vaga da riprendere all'ultimo.",
    });
  }

  const hasHaccpWorkingMemory = args.workingMemory.anchors.some(
    (anchor) => anchor.theme === "haccp_vigilance",
  );
  if (hasHaccpWorkingMemory) {
    hints.push({
      theme: "haccp_needs_fast_closure",
      label: "qui i punti HACCP vanno chiusi in fretta, non lasciati sullo sfondo",
      reason:
        "segnali coerenti dalla memoria del locale sui punti sensibili che tornano quando restano aperti",
      hintLine:
        "Sui punti HACCP questo locale sembra lavorare meglio quando il presidio viene chiuso presto e non lasciato come rumore di fondo.",
    });
  }

  const outcomeByTheme = new Map<
    OutcomeEvidenceTheme,
    { count: number; evidenceLines: string[] }
  >();
  for (const item of [
    ...(args.memoryContextItems || []),
    ...(args.memoryDayContextItems || []),
  ]) {
    for (const evidence of classifyOutcomeEvidence(item)) {
      const hit = outcomeByTheme.get(evidence.theme) || {
        count: 0,
        evidenceLines: [],
      };
      hit.count += 1;
      hit.evidenceLines.push(evidence.line);
      outcomeByTheme.set(evidence.theme, hit);
    }
  }

  const closedWithCheckpoint = outcomeByTheme.get("closed_with_checkpoint");
  if (closedWithCheckpoint && closedWithCheckpoint.count >= 1) {
    hints.push({
      theme: "close_with_evidence",
      label: "qui la chiusura funziona meglio quando resta un'evidenza leggibile",
      reason:
        "segnali di esito gia presenti mostrano punti chiusi con responsabile o ricontrollo",
      hintLine: `Quando un punto viene chiuso, questo locale sembra aiutare il lavoro con una chiusura breve, evidenza e prossimo controllo se serve. Evidenze: ${compactUnique(closedWithCheckpoint.evidenceLines, 2).join(" | ")}`,
    });
  }

  const reopenedOrStalled = outcomeByTheme.get("reopened_or_stalled");
  if (reopenedOrStalled && reopenedOrStalled.count >= 2) {
    hints.push({
      theme: "watch_before_it_slips",
      label: "qui i punti che restano vaghi tendono a riaprirsi o scivolare",
      reason:
        "segnali di esito gia presenti mostrano punti rimasti aperti, riaperti o in ritardo",
      hintLine: `Quando un punto resta aperto, questo ristorante sembra lavorare meglio se Nora lo mette sotto presidio con proprietario e controllo, prima che scivoli. Evidenze: ${compactUnique(reopenedOrStalled.evidenceLines, 2).join(" | ")}`,
    });
  }

  const handoverAfterDone = outcomeByTheme.get("handover_after_done");
  if (handoverAfterDone && handoverAfterDone.count >= 1) {
    hints.push({
      theme: "handover_after_action",
      label: "qui il passaggio consegne funziona meglio dopo un'azione gia verificata",
      reason:
        "segnali di esito gia presenti collegano chiusure o verifiche a passaggi consegne",
      hintLine: `Quando lasci una consegna al turno dopo, questo locale sembra lavorare meglio se dici cosa e gia stato fatto, cosa resta vivo e quando ricontrollarlo. Evidenze: ${compactUnique(handoverAfterDone.evidenceLines, 2).join(" | ")}`,
    });
  }

  if (!hints.length) {
    return {
      shouldUse: false,
      version: "N.learning.outcome.1",
      mode: "off",
      reason: "no_cross_signal_learning_hint_detected",
      outcomeAction: "none",
      outcomeActionLine: "",
      hints: [],
      summary: "learning_hints:off",
      audit: {
        verdict: "pass",
        checkedCases: [
          "uses_existing_signals_only",
          "avoids_fake_learning",
          "keeps_hints_soft",
          "stays_restaurant_specific",
        ],
        warnings: [],
        usesExistingSignalsOnly: true,
        avoidsFakeLearning: true,
        keepsHintsSoft: true,
        staysRestaurantSpecific: true,
      },
      promptBlock: "",
    };
  }

  const trimmedHints = hints.slice(0, 4).map((hint) => ({
    ...hint,
    label: compact(hint.label, 140),
    reason: compact(hint.reason, 180),
    hintLine: compact(hint.hintLine, 220),
  }));

  const hasOutcomeHints = trimmedHints.some((hint) =>
    ["close_with_evidence", "watch_before_it_slips", "handover_after_action"].includes(
      hint.theme,
    ),
  );
  const outcomeAction = resolveOutcomeAction(trimmedHints);
  const learningHints: NoraRestaurantLearningHints = {
    shouldUse: true,
    version: hasOutcomeHints ? "N.learning.outcome.1" : "N.learning.soft.1",
    mode: hasOutcomeHints ? "outcome_learning_hints" : "soft_learning_hints",
    reason: hasOutcomeHints
      ? "cross_signal_and_outcome_learning_hints_detected"
      : "cross_signal_local_learning_hints_detected",
    outcomeAction: outcomeAction.outcomeAction,
    outcomeActionLine: outcomeAction.outcomeActionLine,
    hints: trimmedHints,
    summary: `learning_hints:${trimmedHints
      .map((hint) => hint.theme)
      .join(",")}`,
    audit: buildAudit(trimmedHints),
    promptBlock: "",
  };

  return {
    ...learningHints,
    promptBlock: buildPromptBlock(learningHints),
  };
}
