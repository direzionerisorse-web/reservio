export type NoraFinalPresenceGateResult = {
  version: "N.nora.final.presence_gate.1";
  text: string;
  changed: boolean;
  changedReasons: string[];
  blockedPhrases: string[];
};

type Replacement = {
  pattern: RegExp;
  replacement: string;
  reason: string;
  blockedPhrase: string;
};

const VERSION = "N.nora.final.presence_gate.1" as const;

const TRUTH_GATE_CAUTION_PATTERN =
  /\b(?:non\s+lo\s+considero|finche\s+il\s+sistema|finche\s+il\s+canale|finche\s+il\s+ristoratore|serve\s+conferma|da\s+confermare|da\s+salvare|da\s+inviare)\b/iu;

const REGULATED_OR_CRITICAL_PATTERN =
  /\b(?:haccp|allergen[ioi]|privacy|gdpr|ccnl|contratto|asl|nas|sanzion[ei]|intolleranz[ae]|celiach|sicurezza|critico|urgente|errore|fallit[oaie]|bloccato|fonte\s+mancante|non\s+posso|non\s+vedo|non\s+ho\s+accesso)\b/iu;

const LEADING_REPLACEMENTS: Replacement[] = [
  {
    pattern: /^(?:certo|certamente|assolutamente|perfetto|ok|va bene)[,!.:\s]+(?=\S)/iu,
    replacement: "",
    reason: "removed_generic_opening",
    blockedPhrase: "generic_opening",
  },
  {
    pattern: /^(?:posso|ti posso)\s+aiutarti\s+(?:a|con)\s+/iu,
    replacement: "Partiamo da ",
    reason: "replaced_generic_help_opening",
    blockedPhrase: "generic_help_opening",
  },
  {
    pattern: /^dimmi pure[,!.:]+\s*(?=\S)/iu,
    replacement: "",
    reason: "removed_generic_prompt_opening",
    blockedPhrase: "generic_prompt_opening",
  },
];

const BODY_REPLACEMENTS: Replacement[] = [
  {
    pattern: /\bnon sono in grado\b/giu,
    replacement: "qui non posso muovermi bene",
    reason: "softened_mechanical_refusal",
    blockedPhrase: "non_sono_in_grado",
  },
  {
    pattern: /\bnon ho accesso\b/giu,
    replacement: "qui non vedo",
    reason: "softened_access_wording",
    blockedPhrase: "non_ho_accesso",
  },
];

const CLOSING_REPLACEMENTS: Replacement[] = [
  {
    pattern:
      /\n*(?:se vuoi,?\s*)?(?:posso|ti posso)\s+(?:aiutarti|prepararti|guidarti|fare|trasformare|trasformarlo|trasformarla|mettere|scrivere|organizzare)\b[^.!?\n]*[.!?]?\s*$/iu,
    replacement: "",
    reason: "removed_generic_offer_closing",
    blockedPhrase: "generic_offer_closing",
  },
  {
    pattern: /\n*fammi sapere\s+se\s+vuoi\b[^.!?\n]*[.!?]?\s*$/iu,
    replacement: "",
    reason: "removed_generic_followup_closing",
    blockedPhrase: "generic_followup_closing",
  },
  {
    pattern: /\n*dimmi pure\b[^.!?\n]*[.!?]?\s*$/iu,
    replacement: "",
    reason: "removed_generic_prompt_closing",
    blockedPhrase: "generic_prompt_closing",
  },
  {
    pattern: /\n*se vuoi\s+procediamo\b[^.!?\n]*[.!?]?\s*$/iu,
    replacement: "",
    reason: "removed_generic_proceed_closing",
    blockedPhrase: "generic_proceed_closing",
  },
];

function cleanSpacing(value: string) {
  return value
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function hasOperationalContent(value: string) {
  const compact = value.trim();
  if (compact.length >= 120) return true;
  return (
    compact.includes("\n") ||
    /\b(?:prima|poi|adesso|prossima|mossa|controlla|serve|manca|prenotazion[ei]|evento|cliente|sala|tavol[oi]|turno|servizio|menu|ordine|staff|oggi|domani|orario|area)\b/iu.test(
      compact,
    )
  );
}

function applyReplacements(
  input: string,
  replacements: Replacement[],
  changedReasons: Set<string>,
  blockedPhrases: Set<string>,
  options: { protectWholeAnswer?: boolean } = {},
) {
  let text = input;

  for (const replacement of replacements) {
    replacement.pattern.lastIndex = 0;
    if (!replacement.pattern.test(text)) continue;

    replacement.pattern.lastIndex = 0;
    const next = cleanSpacing(text.replace(replacement.pattern, replacement.replacement));
    if (options.protectWholeAnswer && !next) continue;

    text = next || text;
    changedReasons.add(replacement.reason);
    blockedPhrases.add(replacement.blockedPhrase);
  }

  return text;
}

export function applyNoraFinalPresenceGate(
  input: unknown,
): NoraFinalPresenceGateResult {
  const original = String(input || "").trim();
  if (!original) {
    return {
      version: VERSION,
      text: "",
      changed: false,
      changedReasons: [],
      blockedPhrases: [],
    };
  }

  const changedReasons = new Set<string>();
  const blockedPhrases = new Set<string>();
  const truthCaution = TRUTH_GATE_CAUTION_PATTERN.test(original);
  const protectedContent = truthCaution || REGULATED_OR_CRITICAL_PATTERN.test(original);
  let text = original;

  if (!protectedContent) {
    text = applyReplacements(text, LEADING_REPLACEMENTS, changedReasons, blockedPhrases, {
      protectWholeAnswer: true,
    });
    text = applyReplacements(text, BODY_REPLACEMENTS, changedReasons, blockedPhrases, {
      protectWholeAnswer: true,
    });
  }

  if (hasOperationalContent(text)) {
    text = applyReplacements(text, CLOSING_REPLACEMENTS, changedReasons, blockedPhrases, {
      protectWholeAnswer: true,
    });
  }

  text = cleanSpacing(text) || original;

  return {
    version: VERSION,
    text,
    changed: text !== original,
    changedReasons: Array.from(changedReasons),
    blockedPhrases: Array.from(blockedPhrases),
  };
}

