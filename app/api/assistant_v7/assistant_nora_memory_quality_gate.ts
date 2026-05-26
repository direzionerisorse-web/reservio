import type { NoraMemoryAnswerInfluence } from "./assistant_nora_memory_answer_influence";
import type { NoraMemoryResponseContract } from "./assistant_nora_memory_response_contract";
import type { NoraFeedbackLoop } from "./assistant_nora_feedback_loop";

export type NoraMemoryQualityGateMode =
  | "off"
  | "style_quality"
  | "local_quality"
  | "correction_quality"
  | "repair_quality"
  | "combined_quality";

export type NoraMemoryQualityGate = {
  shouldUse: boolean;
  version: "N.nora.memory.quality-gate.1";
  mode: NoraMemoryQualityGateMode;
  reason: string;
  requiredMoves: string[];
  forbiddenMoves: string[];
  promptBlock: string;
  summary: string;
};

export type NoraMemoryQualityGateFinalAudit = {
  version: "N.nora.memory.quality-gate.1";
  applied: boolean;
  reasons: string[];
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

function unique(values: string[]) {
  return Array.from(
    new Set(values.map((value) => compactText(value, 180)).filter(Boolean)),
  );
}

function resolveMode(args: {
  answerInfluence: NoraMemoryAnswerInfluence;
  responseContract: NoraMemoryResponseContract;
  feedbackLoop: NoraFeedbackLoop;
}): NoraMemoryQualityGateMode {
  if (args.feedbackLoop.shouldUse) return "repair_quality";
  if (
    args.answerInfluence.mode === "combined" ||
    args.responseContract.mode === "combined_guard"
  ) {
    return "combined_quality";
  }
  if (
    args.answerInfluence.mode === "recent_correction" ||
    args.responseContract.mode === "correction_guard"
  ) {
    return "correction_quality";
  }
  if (
    args.answerInfluence.mode === "local_preference" ||
    args.responseContract.mode === "local_guard"
  ) {
    return "local_quality";
  }
  if (
    args.answerInfluence.mode === "style_only" ||
    args.responseContract.mode === "style_guard"
  ) {
    return "style_quality";
  }
  return "off";
}

function requiredMovesFor(mode: NoraMemoryQualityGateMode) {
  const base = [
    "rispondi al punto operativo chiesto, senza preambolo",
    "se puoi agire in modo interno e sicuro, prepara o guida l'azione invece di fare teoria",
    "chiudi con una prossima mossa concreta o con l'unico dato bloccante",
  ];

  switch (mode) {
    case "repair_quality":
      return unique([
        "riconosci la correzione in una frase breve",
        "non giustificarti",
        "riparti dal compito corretto",
        ...base,
      ]);
    case "correction_quality":
      return unique([
        "applica prima la correzione recente del titolare",
        "non ripetere la forma appena corretta",
        ...base,
      ]);
    case "local_quality":
      return unique([
        "usa il modo di lavorare del locale prima delle formule generiche",
        "distingui fatto, preparato, da confermare e dato mancante",
        ...base,
      ]);
    case "style_quality":
      return unique([
        "parla come una persona di servizio, non come un pannello",
        ...base,
      ]);
    case "combined_quality":
      return unique([
        "dai priorita a correzioni recenti, poi preferenze locali, poi stile",
        "se due memorie sembrano in conflitto, scegli la via piu prudente e chiedi un solo chiarimento",
        ...base,
      ]);
    case "off":
    default:
      return [];
  }
}

function forbiddenMovesFor(mode: NoraMemoryQualityGateMode) {
  if (mode === "off") return [];

  return [
    "aprire con si, ok, certo, perfetto o va bene quando non aggiunge valore",
    "chiudere con fammi sapere o dimmi se vuoi senza una prossima mossa",
    "dire che Nora ha salvato, imparato o ricordato se il sistema non lo ha verificato",
    "usare parole interne come runtime, debug, payload, intent, router, fallback, LLM o RAG",
    "cambiare tema verso teoria, food cost o manualistica quando il ristoratore ha chiesto un'azione pratica",
  ];
}

function buildPromptBlock(gate: Omit<NoraMemoryQualityGate, "promptBlock">) {
  if (!gate.shouldUse) return "";

  return [
    "NORA_MEMORY_QUALITY_GATE_V1",
    `- mode: ${gate.mode}`,
    `- reason: ${gate.reason}`,
    "- Scopo: quando esistono memoria, preferenze o correzioni Nora, la risposta visibile deve farle pesare davvero.",
    "- Non aggiungere dati, fonti, calcoli, salvataggi o azioni non verificati.",
    "MOSSE_OBBLIGATORIE:",
    ...gate.requiredMoves.map((move) => `- ${move}`),
    "MOSSE_DA_EVITARE:",
    ...gate.forbiddenMoves.map((move) => `- ${move}`),
  ].join("\n");
}

export function buildNoraMemoryQualityGate(args: {
  answerInfluence: NoraMemoryAnswerInfluence;
  responseContract: NoraMemoryResponseContract;
  feedbackLoop: NoraFeedbackLoop;
}): NoraMemoryQualityGate {
  const mode = resolveMode(args);
  const shouldUse = mode !== "off";
  const requiredMoves = requiredMovesFor(mode);
  const forbiddenMoves = forbiddenMovesFor(mode);
  const reason = shouldUse
    ? "memory_or_correction_must_shape_visible_quality"
    : "no_memory_quality_gate_needed";
  const withoutPrompt: Omit<NoraMemoryQualityGate, "promptBlock"> = {
    shouldUse,
    version: "N.nora.memory.quality-gate.1",
    mode,
    reason,
    requiredMoves,
    forbiddenMoves,
    summary: shouldUse
      ? `memory_quality_gate:${mode}:required=${requiredMoves.length}:forbidden=${forbiddenMoves.length}`
      : "memory_quality_gate:off",
  };

  return {
    ...withoutPrompt,
    promptBlock: buildPromptBlock(withoutPrompt),
  };
}

function stripGenericLead(answer: string) {
  return answer
    .replace(/^\s*(?:si|sì|ok|certo|certamente|perfetto|va bene)[,!.:\s]+/iu, "")
    .trim();
}

function stripInternalWords(answer: string) {
  return answer
    .replace(/\b(?:runtime|debug|payload|intent|router|fallback|llm|rag)\b/giu, "")
    .replace(/\s{2,}/g, " ")
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .trim();
}

function replaceWeakClosing(answer: string) {
  return answer.replace(
    /\n?\s*(?:fammi sapere|dimmi se vuoi|se vuoi posso)\.?\s*$/iu,
    "\n\nProssima mossa: lavoro su quello che mi hai appena chiesto.",
  );
}

function hasUsefulNextMove(answer: string) {
  const text = normalizeText(answer);
  return /prossima mossa|ti preparo|preparo|procedo|manca|da confermare|ho preparato|ho aperto|resta da/.test(
    text,
  );
}

function shouldAppendNextMove(answer: string, gate: NoraMemoryQualityGate) {
  if (!gate.shouldUse) return false;
  if (hasUsefulNextMove(answer)) return false;

  const text = normalizeText(answer);
  if (!text || /errore|fallito|non posso|non riesco/.test(text)) return false;
  if (/memoria operativa|ho salvato|me lo ricordo|mi ricordo/.test(text)) return false;

  return true;
}

export function applyNoraMemoryQualityGateToFinalAnswer(args: {
  answer: string;
  gate: NoraMemoryQualityGate;
}): NoraMemoryQualityGateFinalAudit {
  const original = String(args.answer || "").trim();
  let finalAnswer = original;
  const reasons: string[] = [];

  if (!args.gate.shouldUse || !original) {
    return {
      version: "N.nora.memory.quality-gate.1",
      applied: false,
      reasons,
      finalAnswer: original,
      summary: "memory_quality_gate_final:off",
    };
  }

  const withoutLead = stripGenericLead(finalAnswer);
  if (withoutLead !== finalAnswer) {
    finalAnswer = withoutLead;
    reasons.push("removed_generic_lead");
  }

  const withoutInternalWords = stripInternalWords(finalAnswer);
  if (withoutInternalWords !== finalAnswer) {
    finalAnswer = withoutInternalWords;
    reasons.push("removed_internal_words");
  }

  const withoutWeakClosing = replaceWeakClosing(finalAnswer);
  if (withoutWeakClosing !== finalAnswer) {
    finalAnswer = withoutWeakClosing;
    reasons.push("replaced_weak_closing");
  }

  if (shouldAppendNextMove(finalAnswer, args.gate)) {
    finalAnswer = `${finalAnswer}\n\nProssima mossa: resto sul punto e lo trasformo in una traccia pratica.`;
    reasons.push("added_practical_next_move");
  }

  const applied = finalAnswer !== original || reasons.length > 0;

  return {
    version: "N.nora.memory.quality-gate.1",
    applied,
    reasons: unique(reasons),
    finalAnswer,
    summary: applied
      ? `memory_quality_gate_final:applied:${unique(reasons).join("+")}`
      : "memory_quality_gate_final:no_change",
  };
}
