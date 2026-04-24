import type { NoraRestaurantDecisionContinuity } from "./assistant_nora_restaurant_decision_continuity";
import type { NoraRestaurantOperatingPreferences } from "./assistant_nora_restaurant_operating_preferences";
import type { NoraRestaurantWorkingMemory } from "./assistant_nora_restaurant_working_memory";

export type NoraRestaurantLearningHintTheme =
  | "owner_and_checkpoint"
  | "service_order_first"
  | "reorders_visible"
  | "events_need_runway"
  | "haccp_needs_fast_closure";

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

export type NoraRestaurantLearningHints = {
  shouldUse: boolean;
  version: "N.learning.soft.1";
  mode: "off" | "soft_learning_hints";
  reason: string;
  hints: NoraRestaurantLearningHint[];
  summary: string;
  audit: NoraRestaurantLearningHintsAudit;
  promptBlock: string;
};

function compact(value: unknown, max = 160) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`;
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
    "- version: N.learning.soft.1",
    "- Scopo: dare a Nora piccoli segnali su cosa tende a funzionare in questo locale, usando solo memoria e continuita gia presenti.",
    "- Non chiamarlo apprendimento all'utente e non presentarlo come verita assoluta.",
    "- Usa questi hint solo se aiutano a scegliere meglio la prossima mossa o a lasciare il punto in modo piu utile.",
    "- Se il live del momento dice altro, il presente resta davanti.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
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

export function buildNoraRestaurantLearningHints(args: {
  workingMemory: NoraRestaurantWorkingMemory;
  operatingPreferences: NoraRestaurantOperatingPreferences;
  decisionContinuity: NoraRestaurantDecisionContinuity;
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

  if (!hints.length) {
    return {
      shouldUse: false,
      version: "N.learning.soft.1",
      mode: "off",
      reason: "no_cross_signal_learning_hint_detected",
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

  const learningHints: NoraRestaurantLearningHints = {
    shouldUse: true,
    version: "N.learning.soft.1",
    mode: "soft_learning_hints",
    reason: "cross_signal_local_learning_hints_detected",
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
