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
import {
  guardNoraVisibleLanguage,
} from "./assistant_nora_visible_language_guard";

import type {
  AssistantUiContext,
} from "./assistant_nora_prompt";
import type { TaskRuntimeActionHint } from "./assistant_task_runtime_clarification";

import type {
  NoraInterlocutorAdaptation,
} from "./assistant_interlocutor_adaptation";
import type {
  StrongConsumedOperationalClarificationForShaping,
} from "./assistant_clarification_continuation";
import {
  buildPostClarificationResolvedLead,
} from "./assistant_clarification_continuation";

type ClientOperationalSnapshotShaping = {
  taskKind?: string;
  taskDomain?: string;
  motionState?: string;
  motionTurns?: number;
  currentStep?: string;
  nextUsefulAction?: string;
  primaryPendingQuestion?: string;
  protectedDomains?: string[];
  constraintLabels?: string[];
  timeframe?: string;
  serviceMoment?: string;
  reservationFocus?: string;
  department?: string;
  setupScope?: string;
  riskLabel?: string;
} | null;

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

function ensureSentence(value: string | null | undefined) {
  const text = String(value || "").trim();
  if (!text) return "";

  if (/[.!?]$/.test(text)) return text;
  return `${text}.`;
}

function humanizeOperationalUiLabel(input: unknown) {
  const raw = String(input || "").trim();
  if (!raw) return "";

  const normalized = raw.toLowerCase();
  if (normalized === "staff_schedule" || normalized === "admin__staff__schedule") {
    return "Turni staff";
  }
  if (normalized === "service_start") return "Inizio Servizio";
  if (normalized === "service_end") return "Fine Servizio";
  if (normalized === "cockpit_live") return "Cockpit Live";
  if (normalized === "reservations" || normalized === "prenotazioni") {
    return "Prenotazioni";
  }
  if (normalized === "reservation_form") return "Scheda prenotazione";
  if (normalized === "tables" || normalized === "tavoli") return "Tavoli";
  if (normalized === "floorplan" || normalized === "table_management") {
    return "Mappa tavoli";
  }
  if (normalized === "calendar" || normalized === "calendario") return "Calendario";
  if (normalized === "checkin") return "Check-in";
  if (normalized === "events") return "Eventi";
  if (normalized === "staff_hub") return "Hub staff";
  if (normalized === "haccp") return "HACCP";
  if (normalized === "director") return "Director";
  if (normalized === "docs") return "Manuale operativo";
  if (normalized === "setup") return "Impostazioni iniziali";

  return raw.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

function buildRealPageLead(args: {
  uiContext?: AssistantUiContext | null;
  taskStateLead?: string | null;
  taskRuntimeLead?: string | null;
}) {
  const existingLead = `${String(args.taskStateLead || "")} ${String(args.taskRuntimeLead || "")}`.trim();
  if (existingLead) return "";

  const docTitle = String(args.uiContext?.doc?.title || "").trim();
  const docSection = String(args.uiContext?.doc?.section || "").trim();
  if (docTitle && docSection) {
    return `Sei gia dentro "${docTitle}" nella sezione "${docSection}": lavoriamo direttamente li.`;
  }
  if (docTitle) {
    return `Sei gia dentro "${docTitle}": lavoriamo direttamente li.`;
  }

  const pageLabel = humanizeOperationalUiLabel(args.uiContext?.pageKey);
  if (pageLabel) {
    return `Sei gia dentro ${pageLabel}: lavoriamo direttamente li.`;
  }

  const moduleLabel = humanizeOperationalUiLabel(args.uiContext?.moduleKey);
  if (moduleLabel) {
    return `Sei gia dentro ${moduleLabel}: lavoriamo direttamente li.`;
  }

  return "";
}

function noraPlannerDeptLabelFromId(input: unknown) {
  const deptId = String(input || "").trim().toLowerCase();
  if (!deptId) return "";
  if (deptId === "no_dept") return "senza reparto";
  if (deptId.includes("kitchen") || deptId.includes("cucina") || deptId.includes("pizzeria")) {
    return "cucina";
  }
  if (
    deptId.includes("dining") ||
    deptId.includes("sala") ||
    deptId.includes("restaurant")
  ) {
    return "sala";
  }
  if (deptId.includes("bar")) return "bar";
  if (deptId.includes("host") || deptId.includes("accoglienza")) return "accoglienza";
  return "";
}

function noraPlannerTargetDayLabel(input: unknown) {
  const iso = String(input || "").trim();
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  return `${m[3]}/${m[2]}`;
}

function noraPlannerLineCountLabel(
  input: number | null | undefined,
  singular: string,
  plural?: string,
  fallback?: string,
) {
  if (typeof input !== "number" || !Number.isFinite(input) || input <= 0) {
    return fallback || singular;
  }
  const pluralLabel = plural || singular;
  return input === 1 ? `1 ${singular}` : `${input} ${pluralLabel}`;
}

function sanitizeNonDocsTechnicalWording(answer: string) {
  let out = String(answer || "").trim();
  if (!out) return out;

  const replacements: Array<[RegExp, string]> = [
    [
      /sto leggendo il contesto di[^.!?\n]*[.!?]?/gi,
      "Ti rispondo in modo operativo su questo punto.",
    ],
    [
      /non trovo una sezione del manuale[^.!?\n]*[.!?]?/gi,
      "Su questo punto non ho un passaggio utile da richiamare adesso.",
    ],
    [
      /hai gia del contesto manuale collegato[.!?]?/gi,
      "Ho gi\u00E0 abbastanza contesto per aiutarti su questo punto.",
    ],
    [
      /procedo con la richiesta in modalita operativa locale[.!?]?/gi,
      "Va bene, partiamo subito in modo operativo.",
    ],
    [
      /procedo con la richiesta in modalità operativa locale[.!?]?/gi,
      "Va bene, partiamo subito in modo operativo.",
    ],
    [/\bbaseline standard\b/gi, "copertura standard"],
    [/\bbaseline\b/gi, "base"],
    [/\bdining_room\b/gi, "sala"],
    [/\bkitchen\b/gi, "cucina"],
    [/\bhosting\b/gi, "accoglienza"],
    [
      /restiamo sui turni:\s*ho gia in mano/gi,
      "Ok, il pezzo e chiaro:",
    ],
    [
      /restiamo sui turni:\s*ho già in mano/gi,
      "Ok, il pezzo e chiaro:",
    ],
    [
      /\bterrei 0 gia assegnati,\s*posso muovere 0 persone coerenti e resta un buco di\s*(\d+)\b/gi,
      "non vedo ancora persone agganciate per coprire $1 ruoli",
    ],
    [
      /\bterrei 0 già assegnati,\s*posso muovere 0 persone coerenti e resta un buco di\s*(\d+)\b/gi,
      "non vedo ancora persone agganciate per coprire $1 ruoli",
    ],
    [/\broster staff\b/gi, "personale"],
    [/\bnomi del roster\b/gi, "nomi del personale"],
    [/\bHo i nomi del roster\b/gi, "Ho i nomi del personale"],
    [/\broster\b/gi, "personale"],
    [/Su copertura standard\.\s*Su copertura standard qui/gi, "Su copertura standard qui"],
    [/Su copertura standard\.\s*Su copertura standard/gi, "Su copertura standard"],
    [/\bbaseline proposta\b/gi, "base proposta"],
    [/\bbaseline richiede\b/gi, "base richiede"],
    [/\bblocco unico\b/gi, "fascia principale"],
    [/\bblocco principale del servizio\b/gi, "parte principale del servizio"],
    [/\bblocco principale\b/gi, "parte principale"],
    [/\bblocco centrale\b/gi, "fascia centrale"],
    [/Chiudi ora:\s*Prepara una base serale giorno per giorno usando i nomi del personale\./gi, "Prossima mossa: preparo la traccia serale giorno per giorno con i nomi del personale."],
    [/Ti porto nei turni e chiudiamo subito Prepara una base serale giorno per giorno usando i nomi del personale\./gi, "Ti porto nei turni con la traccia serale gia pronta da controllare."],
    [/\.\./g, "."],
  ];

  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }

  const ownerFacingLabels = [
    "Personale",
    "Attenzione",
    "Bozza operativa",
    "Prima traccia",
    "Nomi da usare come base",
    "Ruoli ancora senza nome",
    "Ruoli base",
    "Pre-assegnazione",
    "Buchi aperti",
    "Chiudi ora",
    "Prossima mossa",
    "Lascia flessibile",
    "Blocco",
    "Ho i nomi del personale",
    "Per la settimana",
    "Base proposta",
  ];

  for (const label of ownerFacingLabels) {
    out = out.replace(
      new RegExp(`\\s+(${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:)`, "g"),
      "\n$1",
    );
  }

  out = out
    .replace(/\s+\|\s+/g, "\n")
    .replace(/([.!?])\s+(Lun|Mar|Mer|Gio|Ven|Sab|Dom):/g, "$1\n$2:")
    .replace(/,\s+e\s+resta\s+/gi, " e resta ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return guardNoraVisibleLanguage(out).text;
}

function startsWithAny(text: string, prefixes: string[]) {
  const normalized = normalizeOperationalAnswerText(text);
  return prefixes.some((prefix) =>
    normalized.startsWith(normalizeOperationalAnswerText(prefix)),
  );
}

function isStableNoCriticalityLabel(value: string | null | undefined) {
  const normalized = normalizeOperationalAnswerText(value);
  if (!normalized) return false;

  return (
    normalized.includes("quadro stabile") &&
    normalized.includes("nessuna criticità forte aperta")
  );
}

function buildGroundedNextRiskHint(args: {
  grounding: NoraOperationalAnswerGrounding;
  currentAnswer: string;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
}) {
  const grounding = args.grounding;
  const adaptation = args.interlocutorAdaptation ?? null;
  const currentAnswer = String(args.currentAnswer || "").trim();
  const normalizedAnswer = normalizeOperationalAnswerText(currentAnswer);

  if (!adaptation?.shouldAnticipateRisks) return "";
  if (!grounding.shouldUse) return "";

  const riskLine = ensureSentence(grounding.riskLine);
  const afterThisLine = ensureSentence(grounding.afterThisLine);

  const alreadyMentionsRisk =
    !!riskLine &&
    (textIncludesLooseTerm(currentAnswer, riskLine) ||
      normalizedAnswer.includes("risch") ||
      normalizedAnswer.includes("criticità"));

  const alreadyMentionsAfterThis =
    !!afterThisLine &&
    (textIncludesLooseTerm(currentAnswer, afterThisLine) ||
      normalizedAnswer.includes("subito dopo") ||
      normalizedAnswer.includes("dopo questo") ||
      normalizedAnswer.includes("poi"));

  if (alreadyMentionsRisk || alreadyMentionsAfterThis) return "";

  if (afterThisLine) {
    const cleanAfterThis = afterThisLine.replace(/^[A-ZÀ-Ý]/, (x) => x.toLowerCase());
    return `Occhio solo al passaggio subito dopo: ${cleanAfterThis}`;
  }

  if (riskLine) {
    const cleanRisk = riskLine.replace(/^[A-ZÀ-Ý]/, (x) => x.toLowerCase());
    return `Occhio solo al rischio che ti può uscire subito dopo: ${cleanRisk}`;
  }

  return "";
}

function applyInterlocutorAdaptationToText(args: {
  answer: string;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  grounding?: NoraOperationalAnswerGrounding | null;
  allowDocsStyle?: boolean;
}) {
  const answer = String(args.answer || "").trim();
  const adaptation = args.interlocutorAdaptation ?? null;
  const grounding = args.grounding ?? null;
  const allowDocsStyle = !!args.allowDocsStyle;

  if (!answer) return answer;

  let out = allowDocsStyle ? answer : sanitizeNonDocsTechnicalWording(answer);

  if (adaptation?.shouldKeepItShort) {
    const paragraphs = out
      .split(/\n\s*\n/)
      .map((x) => x.trim())
      .filter(Boolean);

    if (paragraphs.length > 4) {
      out = paragraphs.slice(0, 4).join("\n\n");
    }
  }

  if (
    adaptation?.guidanceStyle === "assertive_calm" &&
    adaptation.shouldDeEscalate
  ) {
    const normalized = normalizeOperationalAnswerText(out);

    const alreadyCalming =
      normalized.startsWith("ferma un attimo") ||
      normalized.startsWith("ti rimetto ordine") ||
      normalized.startsWith("andiamo in ordine");

    if (!alreadyCalming) {
      out = `Andiamo in ordine.\n\n${out}`;
    }
  }

  if (adaptation?.guidanceStyle === "direct" && adaptation.shouldKeepItShort) {
    out = out.replace(/\n{3,}/g, "\n\n").trim();
  }

  const riskHint =
    adaptation && grounding
      ? buildGroundedNextRiskHint({
          grounding,
          currentAnswer: out,
          interlocutorAdaptation: adaptation,
        })
      : "";

  if (riskHint && !textIncludesLooseTerm(out, riskHint)) {
    const paragraphs = out
      .split(/\n\s*\n/)
      .map((x) => x.trim())
      .filter(Boolean);

    paragraphs.push(riskHint);
    out = paragraphs.join("\n\n");
  }

  return out.trim();
}

function buildPriorityFrameLine(args: {
  grounding: NoraOperationalAnswerGrounding;
}) {
  const grounding = args.grounding;
  const primaryFocus = String(grounding.primaryFocus || "").trim();
  const priorityLabel = String(grounding.priorityLabel || "").trim();
  const focusKind = grounding.focusKind;
  const priorityLevel = grounding.priorityLevel;

  if (priorityLevel === "urgent") {
    if (primaryFocus) {
      return ensureSentence(`Partirei da ${primaryFocus}`);
    }

    if (focusKind === "waiting") {
      return "Partirei dalla lista d'attesa, tenendola stretta finche non si abbassa la pressione.";
    }

    if (focusKind === "issues") {
      return "Partirei dalla criticita aperta che ti pesa di piu sul turno.";
    }

    if (focusKind === "special_notes") {
      return "Partirei dalle note sensibili che ti possono far sbagliare sul turno.";
    }

    if (priorityLabel) {
      return ensureSentence(`Partirei da ${priorityLabel} come primo presidio`);
    }

    return "Partirei dal punto che ti puo mettere in difficolta per primo.";
  }

  if (priorityLevel === "attention") {
    if (primaryFocus) {
      return ensureSentence(`Terrei bene in mano ${primaryFocus}`);
    }

    if (focusKind === "waiting") {
      return "Terrei bene in mano la lista d'attesa prima che inizi a fare pressione.";
    }

    if (focusKind === "issues") {
      return "Terrei bene in mano la criticita aperta che puo allargarsi nel turno.";
    }

    if (focusKind === "special_notes") {
      return "Terrei bene in mano le note sensibili che ti possono far inciampare piu avanti.";
    }

    if (priorityLabel) {
      return ensureSentence(`Terrei bene in mano ${priorityLabel}`);
    }

    return "Terrei bene in mano il segnale operativo piu sensibile del momento.";
  }

  if (primaryFocus) {
    return ensureSentence(`Terrei ${primaryFocus} come primo punto di presidio`);
  }

  if (isStableNoCriticalityLabel(priorityLabel)) {
    return "";
  }

  if (priorityLabel) {
    return ensureSentence(`Terrei ${priorityLabel} come primo punto di presidio`);
  }

  return "";
}

function buildCriticalLine(args: {
  grounding: NoraOperationalAnswerGrounding;
}) {
  const grounding = args.grounding;
  const riskLine = ensureSentence(grounding.riskLine);
  const reasonLine = ensureSentence(grounding.reasonLine);

  if (grounding.priorityLevel === "stable") {
    if (reasonLine) return reasonLine;
    if (riskLine) return riskLine;
    return "";
  }

  if (riskLine) {
    if (
      startsWithAny(riskLine, [
        "la criticità",
        "il rischio",
        "rischio",
        "criticità",
        "il punto più delicato",
        "il punto più sensibile",
      ])
    ) {
      return riskLine;
    }

    return `La criticità più forte adesso è questa: ${riskLine}`;
  }

  if (reasonLine) {
    if (
      startsWithAny(reasonLine, [
        "il punto",
        "la priorità",
        "qui",
        "adesso",
      ])
    ) {
      return reasonLine;
    }

    return `Il motivo per cui partirei da qui è questo: ${reasonLine}`;
  }

  return "";
}

function buildImmediateActionLine(args: {
  grounding: NoraOperationalAnswerGrounding;
}) {
  const grounding = args.grounding;
  const actionFrame = ensureSentence(grounding.voiceActionFrameLine);
  const nextAction = ensureSentence(grounding.nextActionLine);

  if (grounding.priorityLevel === "stable") {
    if (nextAction) {
      if (
        startsWithAny(nextAction, [
          "il primo controllo utile",
          "dal cockpit il primo controllo utile",
        ])
      ) {
        return nextAction;
      }

      return `Come primo controllo, ${nextAction}`;
    }

    if (actionFrame) {
      return `Parti cosi: ${actionFrame}`;
    }

    return "";
  }

  if (actionFrame && nextAction) {
    return `Adesso farei cosi: ${actionFrame} ${nextAction}`;
  }

  if (nextAction) {
    if (
      startsWithAny(nextAction, [
        "fai",
        "vai",
        "apri",
        "verifica",
        "controlla",
        "presidia",
      ])
    ) {
      return nextAction;
    }

    return `Adesso farei questo: ${nextAction}`;
  }

  if (actionFrame) {
    return `Parti cosi: ${actionFrame}`;
  }

  return "";
}

function buildAfterThisLine(args: {
  grounding: NoraOperationalAnswerGrounding;
}) {
  const grounding = args.grounding;
  const afterThisLine = ensureSentence(grounding.afterThisLine);

  if (!afterThisLine) return "";

  if (
    startsWithAny(afterThisLine, [
      "subito dopo",
      "dopo questo",
      "poi",
    ])
  ) {
    return afterThisLine;
  }

  return `Poi ${afterThisLine.replace(/^[A-ZÀ-Ý]/, (x) => x.toLowerCase())}`;
}

function looksWeakForGroundedOperationalAnswer(args: {
  answer: string;
  grounding: NoraOperationalAnswerGrounding;
  postClarificationConsume?: StrongConsumedOperationalClarificationForShaping | null;
  taskStateLead?: string | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const answer = String(args.answer || "").trim();
  const grounding = args.grounding;
  const postClarificationConsume = args.postClarificationConsume ?? null;
  const taskStateLead = String(args.taskStateLead || "").trim();
  const taskRuntimeLead = buildTaskRuntimeShapingLead(args.taskRuntimeAction);

  if (!answer) return true;

  const normalized = normalizeOperationalAnswerText(answer);
  const hasStrongConsumedClarification = !!postClarificationConsume?.strongMatch;

  if (answer.length < (hasStrongConsumedClarification ? 140 : 110)) return true;

  const genericSignals = [
    "controlla prima",
    "verifica prima",
    "ti consiglio",
    "puoi controllare",
    "guarda prima",
    "in questo momento",
    "parti da qui",
    "controlla il quadro",
    "ti aiuto volentieri",
    "dipende dal contesto",
    "serve capire meglio",
    "posso guidarti",
  ];

  const genericHits = genericSignals.filter((x) => normalized.includes(x)).length;

  const mentionsPriority =
    textIncludesLooseTerm(answer, grounding.priorityLabel) ||
    textIncludesLooseTerm(answer, grounding.primaryFocus) ||
    normalized.includes("priorità") ||
    normalized.includes("primo punto") ||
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
    normalized.includes("criticità") ||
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
  const mentionsImmediateAction =
    normalized.includes("fai subito") ||
    normalized.includes("fai così") ||
    normalized.includes("impostazione immediata") ||
    normalized.includes("il primo controllo utile");
  const mentionsVerificationStep =
    normalized.includes("subito dopo") ||
    normalized.includes("dopo questo") ||
    normalized.includes("poi");
  const mentionsOperationalContinuation =
    normalized.includes("restando su") ||
    normalized.includes("su questo tema operativo") ||
    normalized.includes("su questo perimetro operativo") ||
    normalized.includes("su questo momento del servizio") ||
    normalized.includes("su questa copertura") ||
    normalized.includes("su questo evento");
  const mentionsTaskStateLead =
    !!taskStateLead && textIncludesLooseTerm(answer, taskStateLead);
  const mentionsTaskRuntimeLead =
    !!taskRuntimeLead && textIncludesLooseTerm(answer, taskRuntimeLead);
  const hasConcreteTaskLead = mentionsTaskStateLead || mentionsTaskRuntimeLead;

  const structuredCoverage = [
    mentionsPriority,
    mentionsFocus,
    mentionsReason,
    mentionsRisk,
    mentionsNextAction,
    mentionsAfterThis,
    mentionsVoiceLead,
    mentionsVoiceActionFrame,
    mentionsImmediateAction,
    mentionsVerificationStep,
    hasConcreteTaskLead,
  ].filter(Boolean).length;

  if (structuredCoverage <= 2) return true;
  if (!mentionsRisk && !mentionsReason) return true;
  if (!mentionsNextAction && !mentionsImmediateAction && !hasConcreteTaskLead) {
    return true;
  }
  if (structuredCoverage <= 4 && genericHits >= 2) return true;
  if (
    hasStrongConsumedClarification &&
    structuredCoverage <= 5 &&
    !mentionsOperationalContinuation
  ) {
    return true;
  }

  return false;
}

function buildShortPostClarificationLead(
  consume?: StrongConsumedOperationalClarificationForShaping | null,
) {
  return buildPostClarificationResolvedLead(consume);
}

function buildTaskRuntimeShapingLead(
  taskRuntimeAction?: TaskRuntimeActionHint | null,
) {
  if (!taskRuntimeAction?.label) return "";
  const reviewDeptLabel = noraPlannerDeptLabelFromId(taskRuntimeAction.payload?.reviewDeptId);
  const reviewWillApplyCount = taskRuntimeAction.reviewWillApplyCount ?? null;
  const reviewConfirmCount = taskRuntimeAction.reviewConfirmCount ?? null;
  const reviewDeptFocused =
    typeof taskRuntimeAction.payload?.reviewDeptId === "string" &&
    taskRuntimeAction.payload.reviewDeptId.trim().length > 0;

  if (taskRuntimeAction.plannerReviewStage === "partial_apply_pending_confirm") {
    if (taskRuntimeAction.kind === "prepare") {
      return reviewDeptLabel
        ? `Siamo gia dentro la bozza Nora su ${reviewDeptLabel}: rifiniamo solo le righe rimaste da confermare.`
        : reviewDeptFocused
          ? "Siamo gia dentro la bozza Nora del reparto aperto: rifiniamo solo le righe rimaste da confermare."
        : "Siamo gia dentro la bozza Nora: rifiniamo solo le righe rimaste da confermare.";
    }

    if (taskRuntimeAction.kind === "navigate") {
      const targetDayLabel = noraPlannerTargetDayLabel(taskRuntimeAction.targetDate);
      const confirmLabel = noraPlannerLineCountLabel(
        reviewConfirmCount,
        "le righe Nora rimaste",
      );
      return reviewDeptLabel
        ? targetDayLabel
          ? `Ti riporto nel planner del ${targetDayLabel} su ${reviewDeptLabel}: chiudiamo solo ${confirmLabel} da confermare.`
          : `Torniamo sul planner Nora di ${reviewDeptLabel} e chiudiamo solo le righe rimaste da confermare.`
        : reviewDeptFocused
          ? "Torniamo sul planner Nora del reparto aperto e chiudiamo solo le righe rimaste da confermare."
        : "Torniamo sul planner Nora e chiudiamo solo le righe rimaste da confermare.";
    }
  }

  if (taskRuntimeAction.plannerReviewStage === "review_in_progress") {
    if (taskRuntimeAction.kind === "prepare") {
      return reviewDeptLabel
        ? `La bozza Nora su ${reviewDeptLabel} e gia in revisione: chiudiamo ${noraPlannerLineCountLabel(reviewWillApplyCount, "la parte pronta", "le parti pronte")} e teniamo fermo il resto.`
        : reviewDeptFocused
          ? "La bozza Nora del reparto aperto e gia in revisione: chiudiamo solo la parte pronta."
        : "La bozza Nora e gia in revisione: chiudiamo solo la parte pronta.";
    }

    if (taskRuntimeAction.kind === "navigate") {
      const targetDayLabel = noraPlannerTargetDayLabel(taskRuntimeAction.targetDate);
      const readyLabel = noraPlannerLineCountLabel(
        reviewWillApplyCount,
        "la parte pronta",
        "le parti pronte",
      );
      return reviewDeptLabel
        ? targetDayLabel
          ? `Ti riporto nel planner del ${targetDayLabel} su ${reviewDeptLabel}: chiudiamo la review Nora e applichiamo solo ${readyLabel}.`
          : `Torniamo sul planner Nora di ${reviewDeptLabel}: chiudiamo la revisione e applichiamo solo la parte pronta.`
        : reviewDeptFocused
          ? "Torniamo sul planner Nora del reparto aperto: chiudiamo la revisione e applichiamo solo la parte pronta."
        : "Torniamo sul planner Nora: chiudiamo la revisione e applichiamo solo la parte pronta.";
    }
  }

  if (taskRuntimeAction.plannerReviewStage === "review_ready_to_close") {
    if (taskRuntimeAction.kind === "prepare") {
      const readyLabel = noraPlannerLineCountLabel(
        reviewWillApplyCount,
        "1 riga pronta",
        "righe pronte",
        "la parte pronta",
      );
      return reviewDeptLabel
        ? `Siamo gia dentro la review Nora su ${reviewDeptLabel}: hai ${readyLabel} da chiudere adesso.`
        : reviewDeptFocused
          ? `Siamo gia dentro la review Nora del reparto aperto: hai ${readyLabel} da chiudere adesso.`
          : `Siamo gia dentro la review Nora: hai ${readyLabel} da chiudere adesso.`;
    }

    if (taskRuntimeAction.kind === "navigate") {
      const targetDayLabel = noraPlannerTargetDayLabel(taskRuntimeAction.targetDate);
      const readyLabel = noraPlannerLineCountLabel(
        reviewWillApplyCount,
        "1 riga pronta",
        "righe pronte",
        "la parte pronta",
      );
      return reviewDeptLabel
        ? targetDayLabel
          ? `Ti riporto nel planner del ${targetDayLabel} su ${reviewDeptLabel}: trovi ${readyLabel} da chiudere adesso.`
          : `Ti riporto sul planner Nora di ${reviewDeptLabel}: trovi ${readyLabel} da chiudere adesso.`
        : reviewDeptFocused
          ? `Ti riporto sul planner Nora del reparto aperto: trovi ${readyLabel} da chiudere adesso.`
          : `Ti riporto sul planner Nora: trovi ${readyLabel} da chiudere adesso.`;
    }
  }

  if (taskRuntimeAction.kind === "ask") {
    return ensureSentence(taskRuntimeAction.label);
  }

  if (taskRuntimeAction.kind === "prepare") {
    return ensureSentence(`Adesso chiudiamo questo passaggio: ${taskRuntimeAction.label}`);
  }

  if (taskRuntimeAction.kind === "navigate") {
    return ensureSentence(`Il passo utile adesso e questo: ${taskRuntimeAction.label}`);
  }

  if (taskRuntimeAction.kind === "hold") {
    return ensureSentence(`Teniamo fermo questo filo operativo: ${taskRuntimeAction.label}`);
  }

  return "";
}

function buildClientOperationalSnapshotLead(
  snapshot?: ClientOperationalSnapshotShaping,
) {
  if (!snapshot) return "";

  const nextAction = ensureSentence(snapshot.nextUsefulAction);
  const pendingQuestion = ensureSentence(snapshot.primaryPendingQuestion);
  const riskLabel = ensureSentence(snapshot.riskLabel);
  const taskDomain = normalizeOperationalAnswerText(snapshot.taskDomain);
  const motionState = normalizeOperationalAnswerText(snapshot.motionState);
  const motionTurns =
    typeof snapshot.motionTurns === "number" && Number.isFinite(snapshot.motionTurns)
      ? Math.max(0, snapshot.motionTurns)
      : 0;
  const currentStep = String(snapshot.currentStep || "").trim();
  const setupScope = String(snapshot.setupScope || "").trim();
  const dept = String(snapshot.department || "").trim();
  const reservationFocus = String(snapshot.reservationFocus || "").trim();
  const scopeTime = String(snapshot.timeframe || "").trim();
  const scopeService = String(snapshot.serviceMoment || "").trim();
  const staffScope = [dept, scopeTime, scopeService].filter(Boolean).join(" ");
  const reservationScope = [reservationFocus, scopeTime, scopeService]
    .filter(Boolean)
    .join(" ");

  if (motionState === "stuck" && pendingQuestion) {
    const stuckLead =
      motionTurns >= 4
        ? `Siamo ancora incastrati su questo punto da ${motionTurns} passaggi`
        : "Qui ci stiamo incartando sullo stesso punto";
    if (taskDomain === "setup") {
      return setupScope
        ? `${stuckLead}: chiudiamo prima ${setupScope}: ${pendingQuestion}`
        : `${stuckLead}: chiudiamo prima questo pezzo del setup: ${pendingQuestion}`;
    }
    if (taskDomain === "staff") {
      return staffScope
        ? `${stuckLead}: stringiamo sulla squadra ${staffScope}: ${pendingQuestion}`
        : `${stuckLead}: stringiamo sulla squadra: ${pendingQuestion}`;
    }
    if (taskDomain === "reservations") {
      return reservationScope
        ? `${stuckLead}: chiudiamo prima ${reservationScope}: ${pendingQuestion}`
        : `${stuckLead}: chiudiamo prima il nodo prenotazioni aperto: ${pendingQuestion}`;
    }
    return `${stuckLead}: ${pendingQuestion}`;
  }

  if (motionState === "stalled" && nextAction) {
    if (taskDomain === "setup") {
      return setupScope
        ? `Restiamo su ${setupScope} senza saltare ad altro: ${nextAction}`
        : `Restiamo sul setup aperto senza saltare ad altro: ${nextAction}`;
    }
    if (taskDomain === "staff") {
      return staffScope
        ? `Restiamo sulla squadra ${staffScope} senza cambiare binario: ${nextAction}`
        : `Restiamo sulla squadra senza cambiare binario: ${nextAction}`;
    }
    if (taskDomain === "reservations") {
      return reservationScope
        ? `Restiamo su ${reservationScope} senza riaprire altro: ${nextAction}`
        : `Restiamo sulle prenotazioni aperte senza riaprire altro: ${nextAction}`;
    }
    return `Restiamo su questo blocco senza allargarci: ${nextAction}`;
  }

  if (motionState === "advancing" && nextAction) {
    return `Qui il blocco si sta muovendo: ${nextAction}`;
  }

  if (taskDomain === "setup") {
    if (nextAction) {
      return setupScope
        ? `Restiamo su ${setupScope}: ${nextAction}`
        : `Restiamo sul pezzo di setup aperto: ${nextAction}`;
    }
    if (pendingQuestion) {
      return setupScope
        ? `Chiudiamo prima ${setupScope}: ${pendingQuestion}`
        : `Chiudiamo prima questo pezzo del setup: ${pendingQuestion}`;
    }
  }

  if (taskDomain === "staff") {
    const scope = [dept, scopeTime].filter(Boolean).join(" ");
    if (nextAction) {
      return scope
        ? `Restiamo sul piano staff ${scope}: ${nextAction}`
        : `Restiamo sul piano staff aperto: ${nextAction}`;
    }
  }

  if (taskDomain === "reservations") {
    const scope = [reservationFocus, scopeTime, scopeService].filter(Boolean).join(" ");
    if (nextAction) {
      return scope
        ? `Restiamo su ${scope}: ${nextAction}`
        : `Restiamo sul blocco prenotazioni aperto: ${nextAction}`;
    }
  }

  if (taskDomain === "operations" && nextAction) {
    return `Restiamo sul blocco operativo aperto: ${nextAction}`;
  }

  if (currentStep && pendingQuestion) {
    return `Siamo ancora su ${currentStep}: ${pendingQuestion}`;
  }

  if (nextAction && riskLabel) {
    return `${nextAction} ${riskLabel}`;
  }

  return nextAction || pendingQuestion || riskLabel || "";
}

function applyTaskRuntimeUserFacingLead(args: {
  answer: string;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const answer = String(args.answer || "").trim();
  const lead = buildTaskRuntimeShapingLead(args.taskRuntimeAction);

  if (!answer || !lead) return answer;
  if (textIncludesLooseTerm(answer, lead)) return answer;

  return `${lead}\n\n${answer}`.trim();
}

export function buildGroundedOperationalNaturalAnswer(args: {
  grounding: NoraOperationalAnswerGrounding;
  uiContext?: AssistantUiContext | null;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  postClarificationConsume?: StrongConsumedOperationalClarificationForShaping | null;
  taskStateLead?: string | null;
  clientOperationalSnapshot?: ClientOperationalSnapshotShaping;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const grounding = args.grounding;
  const uiContext = sanitizeUiContext(args.uiContext ?? null);
  const postClarificationLead = buildShortPostClarificationLead(
    args.postClarificationConsume ?? null,
  );
  const taskStateLead = ensureSentence(args.taskStateLead);
  const clientOperationalSnapshotLead = ensureSentence(
    buildClientOperationalSnapshotLead(args.clientOperationalSnapshot ?? null),
  );
  const taskRuntimeLead = buildTaskRuntimeShapingLead(args.taskRuntimeAction);
  const realPageLead = buildRealPageLead({
    uiContext,
    taskStateLead: taskStateLead || clientOperationalSnapshotLead,
    taskRuntimeLead,
  });

  const priorityLevel = grounding.priorityLevel;
  const focusKind = grounding.focusKind;
  const primaryFocus = String(grounding.primaryFocus || "").trim();
  const moduleKey = normalizeOperationalAnswerText(uiContext?.moduleKey);
  const pageKey = normalizeOperationalAnswerText(uiContext?.pageKey);

  let openingLine: string;

  if (grounding.voiceLeadLine) {
    openingLine = ensureSentence(grounding.voiceLeadLine);
  } else if (priorityLevel === "urgent") {
    if (focusKind === "area" && primaryFocus) {
      openingLine = `Adesso partirei da ${primaryFocus}. È il punto che chiede presidio vero in questo momento.`;
    } else if (focusKind === "waiting") {
      openingLine =
        "Adesso partirei dalla lista d'attesa. È il punto che può metterti pressione più in fretta.";
    } else if (focusKind === "issues") {
      openingLine =
        "Adesso partirei dalla criticità aperta più pesante. È lì che rischi di perdere mano sul turno.";
    } else if (focusKind === "special_notes") {
      openingLine =
        "Adesso darei priorità alle note sensibili. Sono quelle che possono crearti errore operativo se le lasci scorrere.";
    } else {
      openingLine =
        "Adesso la priorità è tenere il turno in mano con un presidio chiaro, senza disperdere l'attenzione.";
    }
  } else if (priorityLevel === "attention") {
    if (focusKind === "area" && primaryFocus) {
      openingLine = `Io partirei da ${primaryFocus}. Non è ancora fuori controllo, ma è il primo punto da tenere in mano bene.`;
    } else if (focusKind === "waiting") {
      openingLine =
        "Io partirei dalla lista d'attesa, perché è il punto che può alzare pressione senza farsi notare subito.";
    } else if (focusKind === "issues") {
      openingLine =
        "Io partirei dalle criticità aperte, così rimetti ordine dove il turno può complicarsi.";
    } else {
      openingLine =
        "Io partirei dal punto più sensibile del turno, tenendo la regia stretta e senza aprire controlli inutili.";
    }
  } else {
    if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
      openingLine =
        "Il quadro per ora è gestibile. Dal cockpit partirei dal primo controllo che può cambiare il ritmo del turno.";
    } else if (moduleKey === "service_start" || pageKey === "service_start") {
      openingLine =
        "Il quadro per ora è regolare. In apertura conviene partire dal primo controllo davvero utile, senza aprire tutto insieme.";
    } else if (primaryFocus) {
      openingLine = `Il quadro per ora è sotto controllo. Terrei ${primaryFocus} come primo punto di verifica utile.`;
    } else {
      openingLine =
        "In questo momento non vedo una criticità forte aperta. Partirei dal primo controllo utile vero, senza inventare urgenze.";
    }
  }

  const priorityFrameLine = buildPriorityFrameLine({ grounding });

  const contextLine =
    grounding.moduleContextLine && priorityLevel !== "stable"
      ? ensureSentence(grounding.moduleContextLine)
      : null;

  const criticalLine = buildCriticalLine({ grounding });
  const immediateActionLine = buildImmediateActionLine({ grounding });
  const afterThisLine = buildAfterThisLine({ grounding });

  const baseAnswer = [
    taskRuntimeLead ||
      taskStateLead ||
      clientOperationalSnapshotLead ||
      postClarificationLead ||
      realPageLead,
    openingLine,
    priorityFrameLine,
    contextLine,
    criticalLine,
    immediateActionLine,
    afterThisLine,
  ]
    .filter(Boolean)
    .join("\n\n");

  return applyInterlocutorAdaptationToText({
    answer: baseAnswer,
    interlocutorAdaptation: args.interlocutorAdaptation ?? null,
    grounding,
  });
}

export function shapeGroundedOperationalFinalAnswer(args: {
  modelAnswer: string;
  grounding: NoraOperationalAnswerGrounding;
  uiContext?: AssistantUiContext | null;
  forceLocalGroundedAnswer?: boolean;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  postClarificationConsume?: StrongConsumedOperationalClarificationForShaping | null;
  taskStateLead?: string | null;
  clientOperationalSnapshot?: ClientOperationalSnapshotShaping;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
  allowDocsStyle?: boolean;
}) {
  const modelAnswer = String(args.modelAnswer || "").trim();
  const grounding = args.grounding;

  if (!grounding.shouldUse) {
    return {
      answer: applyInterlocutorAdaptationToText({
        answer: modelAnswer,
        interlocutorAdaptation: args.interlocutorAdaptation ?? null,
        grounding,
        allowDocsStyle: args.allowDocsStyle,
      }),
      shapingMode: "llm" as const,
      shapedLocally: false,
    };
  }

  const localNaturalAnswer = buildGroundedOperationalNaturalAnswer({
    grounding,
    uiContext: args.uiContext,
    interlocutorAdaptation: args.interlocutorAdaptation ?? null,
    postClarificationConsume: args.postClarificationConsume ?? null,
    taskStateLead: args.taskStateLead ?? null,
    clientOperationalSnapshot: args.clientOperationalSnapshot ?? null,
    taskRuntimeAction: args.taskRuntimeAction ?? null,
  });

  if (args.forceLocalGroundedAnswer) {
    return {
      answer: localNaturalAnswer,
      shapingMode: "local_natural_grounded" as const,
      shapedLocally: true,
    };
  }

  if (
    looksWeakForGroundedOperationalAnswer({
      answer: modelAnswer,
      grounding,
      postClarificationConsume: args.postClarificationConsume ?? null,
      taskStateLead: args.taskStateLead ?? null,
      taskRuntimeAction: args.taskRuntimeAction ?? null,
    })
  ) {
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
    !normalizedModelAnswer.includes("regia") &&
    !normalizedModelAnswer.includes("fai così") &&
    grounding.priorityLevel !== "stable";

  if (shouldAppendVoiceFrame) {
    return {
      answer: applyInterlocutorAdaptationToText({
      answer: `${modelAnswer}\n\nAdesso farei cosi: ${ensureSentence(grounding.voiceActionFrameLine)}`,
        interlocutorAdaptation: args.interlocutorAdaptation ?? null,
        grounding,
        allowDocsStyle: args.allowDocsStyle,
      }),
      shapingMode: "hybrid" as const,
      shapedLocally: true,
    };
  }

  const shouldAppendNextStep =
    !!grounding.afterThisLine &&
    !textIncludesLooseTerm(modelAnswer, grounding.afterThisLine) &&
    !normalizedModelAnswer.includes("subito dopo") &&
    !normalizedModelAnswer.includes("dopo questo") &&
    !normalizedModelAnswer.includes("poi");

  if (shouldAppendNextStep) {
    return {
      answer: applyInterlocutorAdaptationToText({
        answer: `${modelAnswer}\n\n${buildAfterThisLine({ grounding })}`,
        interlocutorAdaptation: args.interlocutorAdaptation ?? null,
        grounding,
        allowDocsStyle: args.allowDocsStyle,
      }),
      shapingMode: "hybrid" as const,
      shapedLocally: true,
    };
  }

  return {
    answer: applyInterlocutorAdaptationToText({
      answer: modelAnswer,
      interlocutorAdaptation: args.interlocutorAdaptation ?? null,
      grounding,
      allowDocsStyle: args.allowDocsStyle,
    }),
    shapingMode: "llm" as const,
    shapedLocally: false,
  };
}

export function sanitizeFinalOperationalWording(args: {
  answer: string;
  allowDocsStyle?: boolean;
}) {
  const cleaned = args.allowDocsStyle
    ? String(args.answer || "").trim()
    : sanitizeNonDocsTechnicalWording(String(args.answer || "").trim());
  return guardNoraVisibleLanguage(cleaned).text;
}

export function refineFinalAnswerWithTaskRuntime(args: {
  answer: string;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
  allowDocsStyle?: boolean;
}) {
  return sanitizeFinalOperationalWording({
    answer: applyTaskRuntimeUserFacingLead({
      answer: args.answer,
      taskRuntimeAction: args.taskRuntimeAction,
    }),
    allowDocsStyle: args.allowDocsStyle,
  });
}
