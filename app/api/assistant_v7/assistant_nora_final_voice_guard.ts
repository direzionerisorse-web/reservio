import { guardNoraVisibleLanguage } from "./assistant_nora_visible_language_guard";

export type NoraFinalVoiceGuardResult = {
  version: "N.nora.voice.human_cleanup.1";
  text: string;
  changed: boolean;
  changedReasons: string[];
  blockedTerms: string[];
};

type Replacement = {
  pattern: RegExp;
  replacement: string;
  reason: string;
};

const LEADING_REPLACEMENTS: Replacement[] = [
  {
    pattern: /^(?:certo|certamente|assolutamente|perfetto|ok|va bene)[,!.:\s]+(?=(?:ti|per|su|qui|adesso|ora|posso|procedo|apro|porto|preparo|metto|controllo)\b)/iu,
    replacement: "",
    reason: "removed_generic_opening",
  },
  {
    pattern: /^ti seguo[,!.:\s]+/iu,
    replacement: "",
    reason: "removed_chatbot_opening",
  },
  {
    pattern: /^come assistente[,!.:\s]+/iu,
    replacement: "",
    reason: "removed_assistant_opening",
  },
  {
    pattern: /^s(?:i|\u00ec),?\s+su questo ti posso aiutare[,!.:\s]+/iu,
    replacement: "",
    reason: "removed_generic_help_opening",
  },
];

const BODY_REPLACEMENTS: Replacement[] = [
  {
    pattern: /\bnon ho abbastanza informazioni\b/gi,
    replacement: "mi manca un dato per chiuderla bene",
    reason: "softened_missing_data",
  },
  {
    pattern: /\bnon posso aiutarti\b/gi,
    replacement: "qui non posso muovermi in sicurezza",
    reason: "softened_refusal",
  },
];

const CLOSING_PATTERNS: Replacement[] = [
  {
    pattern: /\n*(?:sono qui se hai bisogno|fammi sapere se hai bisogno|resto a disposizione)\.?\s*$/iu,
    replacement: "",
    reason: "removed_generic_closing",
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

function applyReplacements(text: string, replacements: Replacement[]) {
  let next = text;
  const reasons: string[] = [];

  for (const replacement of replacements) {
    replacement.pattern.lastIndex = 0;
    if (!replacement.pattern.test(next)) continue;
    replacement.pattern.lastIndex = 0;
    next = next.replace(replacement.pattern, replacement.replacement);
    reasons.push(replacement.reason);
  }

  return { text: next, reasons };
}

export function applyNoraFinalVoiceGuard(
  input: unknown,
): NoraFinalVoiceGuardResult {
  const original = String(input || "").trim();
  if (!original) {
    return {
      version: "N.nora.voice.human_cleanup.1",
      text: "",
      changed: false,
      changedReasons: [],
      blockedTerms: [],
    };
  }

  let text = original;
  const changedReasons: string[] = [];

  const leading = applyReplacements(text, LEADING_REPLACEMENTS);
  text = leading.text;
  changedReasons.push(...leading.reasons);

  const body = applyReplacements(text, BODY_REPLACEMENTS);
  text = body.text;
  changedReasons.push(...body.reasons);

  const closing = applyReplacements(text, CLOSING_PATTERNS);
  text = closing.text;
  changedReasons.push(...closing.reasons);

  const visibleLanguage = guardNoraVisibleLanguage(cleanSpacing(text));
  text = visibleLanguage.text;
  if (visibleLanguage.changed) {
    changedReasons.push("guarded_visible_language");
  }

  return {
    version: "N.nora.voice.human_cleanup.1",
    text,
    changed: text !== original,
    changedReasons: Array.from(new Set(changedReasons)),
    blockedTerms: visibleLanguage.blockedTerms,
  };
}
