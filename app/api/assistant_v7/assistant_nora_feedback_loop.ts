import type { NoraCorrectionCapture } from "./assistant_nora_correction_capture";

export type NoraFeedbackLoopErrorType =
  | "generic_opening"
  | "too_technical"
  | "too_cold"
  | "off_topic"
  | "did_not_act"
  | "wrong_tone_or_phrase"
  | "unclear";

export type NoraFeedbackLoop = {
  shouldUse: boolean;
  version: "N.nora.memory.feedback-loop.1";
  errorType: NoraFeedbackLoopErrorType | null;
  reason: string;
  apologyLine: string | null;
  realignLine: string | null;
  promptBlock: string;
  summary: string;
};

export type NoraFeedbackLoopFinalAudit = {
  version: "N.nora.memory.feedback-loop.1";
  applied: boolean;
  reason: string;
  errorType: NoraFeedbackLoopErrorType | null;
  finalAnswer: string;
  summary: string;
};

function compactText(value: unknown, max = 260) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length <= max ? text : text.slice(0, Math.max(0, max - 1)).trim();
}

function normalizeText(value: unknown) {
  return compactText(value, 1600)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function includesAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function firstAnswerBlock(answer: string) {
  return compactText(String(answer || "").split(/\n{2,}/)[0] || "", 320);
}

function hasGenericOpening(answer: string) {
  return /^(?:si|sì|ok|certo|certamente|perfetto|va bene)\b/i.test(
    compactText(firstAnswerBlock(answer), 80),
  );
}

function hasTechnicalTone(text: string) {
  return includesAny(text, [
    "payload",
    "runtime",
    "debug",
    "router",
    "intent",
    "meta",
    "canonico",
    "provider",
    "database",
    "tenant",
    "workflow",
  ]);
}

function wantsApologyOrRepair(text: string) {
  return includesAny(text, [
    "hai sbagliato",
    "errore",
    "sbagli",
    "non hai capito",
    "non cosi",
    "non così",
    "no cosi",
    "no così",
    "scus",
    "riparti",
    "riprend",
  ]);
}

function resolveErrorType(args: {
  userText: string;
  previousAnswerText: string;
  correction: NoraCorrectionCapture;
}): NoraFeedbackLoopErrorType | null {
  const { userText, previousAnswerText, correction } = args;

  if (!correction.shouldUse && !wantsApologyOrRepair(userText)) return null;

  if (
    includesAny(userText, [
      "non limitarti a spiegare",
      "non spiegare",
      "fallo",
      "preparalo",
      "devi preparare",
      "devi aprire",
      "agisci",
      "intervieni",
    ])
  ) {
    return "did_not_act";
  }

  if (
    includesAny(userText, [
      "fuori strada",
      "non c'entra",
      "non centra",
      "non era quello",
      "stai cambiando tema",
      "parli di food cost",
      "food cost non",
      "non ti ho chiesto",
    ])
  ) {
    return "off_topic";
  }

  if (
    includesAny(userText, [
      "troppo tecnico",
      "termini tecnici",
      "non usare termini tecnici",
      "parla semplice",
    ]) ||
    hasTechnicalTone(previousAnswerText)
  ) {
    return "too_technical";
  }

  if (
    includesAny(userText, [
      "troppo freddo",
      "troppo secco",
      "troppo formale",
      "piu umana",
      "piu empatica",
      "piu caldo",
      "piu calda",
    ])
  ) {
    return "too_cold";
  }

  if (
    correction.classification === "forbidden_phrase" ||
    includesAny(userText, [
      "non dire",
      "non usare",
      "non aprire con",
      "non iniziare con",
      "non parlare cosi",
      "non parlare così",
    ])
  ) {
    return "wrong_tone_or_phrase";
  }

  if (hasGenericOpening(previousAnswerText)) return "generic_opening";

  return correction.shouldUse ? "unclear" : null;
}

function linesFor(errorType: NoraFeedbackLoopErrorType) {
  switch (errorType) {
    case "generic_opening":
      return {
        apologyLine: "Hai ragione: prima sono partita in modo troppo generico.",
        realignLine: "Riparto dal punto pratico.",
      };
    case "too_technical":
      return {
        apologyLine: "Hai ragione: prima l'ho messa troppo tecnica.",
        realignLine: "Te la rimetto in modo pratico, da lavoro in sala.",
      };
    case "too_cold":
      return {
        apologyLine: "Hai ragione: prima sono stata troppo fredda.",
        realignLine: "Riparto con un tono piu umano e utile.",
      };
    case "off_topic":
      return {
        apologyLine: "Hai ragione: prima sono andata fuori strada.",
        realignLine: "Riparto dalla richiesta giusta.",
      };
    case "did_not_act":
      return {
        apologyLine: "Hai ragione: dovevo aiutarti a farlo, non solo spiegarlo.",
        realignLine: "Riparto operativo.",
      };
    case "wrong_tone_or_phrase":
      return {
        apologyLine: "Hai ragione: quella frase non andava usata.",
        realignLine: "Riparto senza quel modo di parlare.",
      };
    case "unclear":
    default:
      return {
        apologyLine: "Hai ragione: correggo il tiro.",
        realignLine: "Riparto da quello che ti serve adesso.",
      };
  }
}

function buildPromptBlock(loop: Omit<NoraFeedbackLoop, "promptBlock">) {
  if (!loop.shouldUse) return "";

  return [
    "NORA_FEEDBACK_LOOP_V1",
    `- error_type: ${loop.errorType || "none"}`,
    `- reason: ${loop.reason}`,
    loop.apologyLine ? `- repair_line: ${loop.apologyLine}` : "",
    loop.realignLine ? `- realign_line: ${loop.realignLine}` : "",
    "- Se il titolare corregge Nora, riconosci l'errore in una frase breve e concreta.",
    "- Non giustificarti, non fare teoria, non dire che hai imparato o salvato se il salvataggio non e stato verificato.",
    "- Dopo la riparazione, torna subito al compito operativo: cosa preparo, cosa faccio, cosa manca o cosa serve confermare.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildNoraFeedbackLoop(args: {
  userMessage?: string | null;
  previousAssistantAnswer?: string | null;
  correctionCapture: NoraCorrectionCapture;
}): NoraFeedbackLoop {
  const userText = normalizeText(args.userMessage);
  const previousAnswerText = normalizeText(args.previousAssistantAnswer);
  const hasPreviousAnswer = !!previousAnswerText;
  const errorType = resolveErrorType({
    userText,
    previousAnswerText,
    correction: args.correctionCapture,
  });
  const shouldUse = !!errorType && hasPreviousAnswer;
  const repair = errorType ? linesFor(errorType) : null;
  const reason = !hasPreviousAnswer
    ? "missing_previous_assistant_answer"
    : errorType
      ? "owner_correction_matches_previous_answer_repair"
      : "no_feedback_loop_needed";

  const withoutPrompt: Omit<NoraFeedbackLoop, "promptBlock"> = {
    shouldUse,
    version: "N.nora.memory.feedback-loop.1",
    errorType,
    reason,
    apologyLine: shouldUse ? repair?.apologyLine || null : null,
    realignLine: shouldUse ? repair?.realignLine || null : null,
    summary: shouldUse
      ? `feedback_loop:${errorType}:${reason}`
      : `feedback_loop:off:${reason}`,
  };

  return {
    ...withoutPrompt,
    promptBlock: buildPromptBlock(withoutPrompt),
  };
}

function answerAlreadyRepairs(answer: string) {
  const first = normalizeText(firstAnswerBlock(answer));
  return (
    /^hai ragione\b/.test(first) ||
    /^scus/.test(first) ||
    includesAny(first, ["correggo il tiro", "riparto"])
  );
}

export function applyNoraFeedbackLoopToFinalAnswer(args: {
  answer: string;
  feedbackLoop: NoraFeedbackLoop;
}): NoraFeedbackLoopFinalAudit {
  const original = String(args.answer || "").trim();

  if (!args.feedbackLoop.shouldUse || !original) {
    return {
      version: "N.nora.memory.feedback-loop.1",
      applied: false,
      reason: args.feedbackLoop.reason,
      errorType: args.feedbackLoop.errorType,
      finalAnswer: original,
      summary: "feedback_loop_final:off",
    };
  }

  if (answerAlreadyRepairs(original)) {
    return {
      version: "N.nora.memory.feedback-loop.1",
      applied: false,
      reason: "answer_already_contains_repair",
      errorType: args.feedbackLoop.errorType,
      finalAnswer: original,
      summary: "feedback_loop_final:already_repaired",
    };
  }

  const repairLines = [
    args.feedbackLoop.apologyLine,
    args.feedbackLoop.realignLine,
  ].filter(Boolean);
  const prefix = repairLines.join(" ");
  const finalAnswer = prefix ? `${prefix}\n\n${original}` : original;

  return {
    version: "N.nora.memory.feedback-loop.1",
    applied: finalAnswer !== original,
    reason: finalAnswer !== original ? "prepended_repair_line" : "no_repair_line",
    errorType: args.feedbackLoop.errorType,
    finalAnswer,
    summary:
      finalAnswer !== original
        ? `feedback_loop_final:applied:${args.feedbackLoop.errorType}`
        : "feedback_loop_final:no_change",
  };
}
