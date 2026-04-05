/* app/api/assistant_v7/assistant_operational_answer_shaping.ts
 * Helper di shaping finale per risposte operative grounded.
 * Nessuna logica di routing o provider: solo rifinitura locale del testo.
 */

import {
  type NoraOperationalAnswerGrounding,
} from "./assistant_operational_answer_grounding";

import {
  sanitizeUiContext,
} from "./assistant_ui_context";

import type {
  AssistantUiContext,
} from "./assistant_nora_prompt";

function normalizeOperationalAnswerText(input: unknown) {
  return String(input || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function textIncludesLooseTerm(text: string, term: string | null | undefined) {
  const hay = normalizeOperationalAnswerText(text);
  const needle = normalizeOperationalAnswerText(term);

  if (!hay || !needle) return false;
  if (hay.includes(needle)) return true;

  const needleTokens = needle.split(" ").filter((x) => x.length >= 4);
  if (!needleTokens.length) return false;

  return needleTokens.every((token) => hay.includes(token));
}

function looksWeakForGroundedOperationalAnswer(args: {
  answer: string;
  grounding: NoraOperationalAnswerGrounding;
}) {
  const answer = String(args.answer || "").trim();
  const grounding = args.grounding;

  if (!answer) return true;

  const normalized = normalizeOperationalAnswerText(answer);

  if (answer.length < 110) return true;

  const genericSignals = [
    "controlla prima",
    "verifica prima",
    "ti consiglio",
    "puoi controllare",
    "guarda prima",
    "in questo momento",
    "parti da qui",
    "controlla il quadro",
  ];

  const genericHits = genericSignals.filter((x) => normalized.includes(x)).length;

  const mentionsPriority =
    textIncludesLooseTerm(answer, grounding.priorityLabel) ||
    normalized.includes("priorità") ||
    normalized.includes("punto più delicato") ||
    normalized.includes("punto più sensibile") ||
    normalized.includes("punto da presidiare");

  const mentionsFocus =
    textIncludesLooseTerm(answer, grounding.primaryFocus) ||
    textIncludesLooseTerm(answer, grounding.moduleContextLine);

  const mentionsReason = textIncludesLooseTerm(answer, grounding.reasonLine);
  const mentionsRisk =
    textIncludesLooseTerm(answer, grounding.riskLine) ||
    normalized.includes("risch") ||
    normalized.includes("ritard") ||
    normalized.includes("accum");
  const mentionsNextAction = textIncludesLooseTerm(
    answer,
    grounding.nextActionLine,
  );
  const mentionsAfterThis = textIncludesLooseTerm(
    answer,
    grounding.afterThisLine,
  );
  const mentionsVoiceLead = textIncludesLooseTerm(
    answer,
    grounding.voiceLeadLine,
  );
  const mentionsVoiceActionFrame = textIncludesLooseTerm(
    answer,
    grounding.voiceActionFrameLine,
  );

  const structuredCoverage = [
    mentionsPriority,
    mentionsFocus,
    mentionsReason,
    mentionsRisk,
    mentionsNextAction,
    mentionsAfterThis,
    mentionsVoiceLead,
    mentionsVoiceActionFrame,
  ].filter(Boolean).length;

  if (structuredCoverage <= 2) return true;
  if (structuredCoverage <= 3 && genericHits >= 2) return true;

  return false;
}

export function buildGroundedOperationalNaturalAnswer(args: {
  grounding: NoraOperationalAnswerGrounding;
  uiContext?: AssistantUiContext | null;
}) {
  const grounding = args.grounding;
  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  const priorityLevel = grounding.priorityLevel;
  const focusKind = grounding.focusKind;
  const primaryFocus = String(grounding.primaryFocus || "").trim();
  const moduleKey = normalizeOperationalAnswerText(uiContext?.moduleKey);
  const pageKey = normalizeOperationalAnswerText(uiContext?.pageKey);

  let openingLine: string;

  if (grounding.voiceLeadLine) {
    openingLine = grounding.voiceLeadLine;
  } else if (priorityLevel === "urgent") {
    if (focusKind === "area" && primaryFocus) {
      openingLine = `Adesso partirei da ${primaryFocus}. È il punto che chiede presidio vero in questo momento.`;
    } else if (focusKind === "waiting") {
      openingLine =
        "Adesso partirei dalla lista d'attesa. È il punto che può sporcarti il ritmo più in fretta.";
    } else if (focusKind === "issues") {
      openingLine =
        "Adesso partirei dalla criticità aperta più pesante. È lì che rischi di perdere pulizia operativa.";
    } else if (focusKind === "special_notes") {
      openingLine =
        "Adesso darei priorità alle note sensibili. Sono quelle che possono crearti errore operativo se le lasci scorrere.";
    } else {
      openingLine =
        "Adesso la priorità è tenere il servizio in mano con un presidio chiaro, senza disperdere l'attenzione.";
    }
  } else if (priorityLevel === "attention") {
    if (focusKind === "area" && primaryFocus) {
      openingLine = `Io partirei da ${primaryFocus}. Non è ancora fuori controllo, ma è il primo punto da tenere in mano bene.`;
    } else if (focusKind === "waiting") {
      openingLine =
        "Io partirei dalla lista d'attesa, perché è il punto che può alzare pressione senza farsi notare subito.";
    } else if (focusKind === "issues") {
      openingLine =
        "Io partirei dalle criticità aperte, così rimetti ordine dove il turno può perdere pulizia.";
    } else {
      openingLine =
        "Io partirei dal punto più sensibile del turno, tenendo la regia stretta e senza aprire controlli inutili.";
    }
  } else {
    if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
      openingLine =
        "Il quadro per ora è gestibile. Dal cockpit terrei una regia pulita sul primo segnale che può cambiare direzione al turno.";
    } else if (moduleKey === "service_start" || pageKey === "service_start") {
      openingLine =
        "Il quadro per ora è regolare. In apertura conviene partire dal primo collo di bottiglia probabile e non disperdere i controlli.";
    } else if (primaryFocus) {
      openingLine = `Il quadro per ora è sotto controllo, ma terrei ${primaryFocus} come primo punto di presidio.`;
    } else {
      openingLine =
        "Il quadro per ora è sotto controllo, ma conviene restare ordinati sul primo punto che può cambiare passo al servizio.";
    }
  }

  const contextLine =
    grounding.moduleContextLine && priorityLevel !== "stable"
      ? grounding.moduleContextLine
      : null;

  const paragraphTwo = [grounding.reasonLine, grounding.riskLine]
    .filter(Boolean)
    .join(" ");

  const paragraphThree = [
    grounding.voiceActionFrameLine,
    grounding.nextActionLine,
    grounding.afterThisLine,
  ]
    .filter(Boolean)
    .join(" ");

  return [openingLine, contextLine, paragraphTwo, paragraphThree]
    .filter(Boolean)
    .join("\n\n");
}

export function shapeGroundedOperationalFinalAnswer(args: {
  modelAnswer: string;
  grounding: NoraOperationalAnswerGrounding;
  uiContext?: AssistantUiContext | null;
  forceLocalGroundedAnswer?: boolean;
}) {
  const modelAnswer = String(args.modelAnswer || "").trim();
  const grounding = args.grounding;

  if (!grounding.shouldUse) {
    return {
      answer: modelAnswer,
      shapingMode: "llm" as const,
      shapedLocally: false,
    };
  }

  const localNaturalAnswer = buildGroundedOperationalNaturalAnswer({
    grounding,
    uiContext: args.uiContext,
  });

  if (args.forceLocalGroundedAnswer) {
    return {
      answer: localNaturalAnswer,
      shapingMode: "local_natural_grounded" as const,
      shapedLocally: true,
    };
  }

  if (looksWeakForGroundedOperationalAnswer({ answer: modelAnswer, grounding })) {
    return {
      answer: localNaturalAnswer,
      shapingMode: "local_natural_grounded" as const,
      shapedLocally: true,
    };
  }

  const normalizedModelAnswer = normalizeOperationalAnswerText(modelAnswer);

  const shouldAppendVoiceFrame =
    !!grounding.voiceActionFrameLine &&
    !textIncludesLooseTerm(modelAnswer, grounding.voiceActionFrameLine) &&
    !normalizedModelAnswer.includes("impostazione di regia") &&
    !normalizedModelAnswer.includes("regia");

  if (shouldAppendVoiceFrame) {
    return {
      answer: `${modelAnswer}\n\nImpostazione di regia: ${grounding.voiceActionFrameLine}`,
      shapingMode: "hybrid" as const,
      shapedLocally: true,
    };
  }

  const shouldAppendNextStep =
    !!grounding.afterThisLine &&
    !textIncludesLooseTerm(modelAnswer, grounding.afterThisLine) &&
    !normalizedModelAnswer.includes("subito dopo") &&
    !normalizedModelAnswer.includes("dopo questo");

  if (shouldAppendNextStep) {
    return {
      answer: `${modelAnswer}\n\nSubito dopo, ${grounding.afterThisLine}`,
      shapingMode: "hybrid" as const,
      shapedLocally: true,
    };
  }

  return {
    answer: modelAnswer,
    shapingMode: "llm" as const,
    shapedLocally: false,
  };
}