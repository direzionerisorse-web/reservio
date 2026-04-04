// app/api/assistant_v7/assistant_operational_answer_grounding.ts
// Nora Operational Answer Grounding V1
// Trasforma i segnali operativi sintetici in una base risposta più concreta,
// ordinata e caposervizio, senza demandare tutta la decisione al modello esterno.

import type { NoraBrainDecision } from "./assistant_brain_core";
import type {
  NoraOperationalAreaPressure,
  NoraOperationalSignals,
  NoraPressureLevel,
  NoraServiceLoad,
} from "./assistant_operational_signals";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraOperationalAnswerPriorityLevel =
  | "stable"
  | "attention"
  | "urgent";

export type NoraOperationalGroundingFocusKind =
  | "area"
  | "waiting"
  | "issues"
  | "special_notes"
  | "service_load"
  | "stability";

export type NoraOperationalAnswerGrounding = {
  shouldUse: boolean;
  priorityLevel: NoraOperationalAnswerPriorityLevel;
  priorityLabel: string;
  focusKind: NoraOperationalGroundingFocusKind;
  primaryFocus: string | null;
  reasonLine: string | null;
  nextActionLine: string | null;
  groundedSummary: string;
  groundedAnswer: string;
  groundingFacts: string[];
  promptBlock: string;
};

type TodayOperationalStatusLike = {
  waitingCount?: number | null;
  waitingGuests?: number | null;
  specialNotes?: Array<{
    time?: string | null;
    area?: string | null;
    pax?: number | null;
    snippet?: string | null;
  }> | null;
  issues?: string[] | null;
} | null;

function asNumber(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function hasStrongOperationalLane(brainDecision: NoraBrainDecision | null | undefined) {
  const lane = String(brainDecision?.lane || "").trim().toLowerCase();

  return lane === "local_operational" || lane === "director_operational";
}

function shouldUseOperationalGrounding(args: {
  brainDecision?: NoraBrainDecision | null;
  operationalSignals?: NoraOperationalSignals | null;
}) {
  const brainDecision = args.brainDecision ?? null;
  const operationalSignals = args.operationalSignals ?? null;

  if (!brainDecision || !operationalSignals) return false;

  if (
    brainDecision.operationalSituationalQuestion ||
    brainDecision.shouldPreferOperationalReply
  ) {
    return hasStrongOperationalLane(brainDecision);
  }

  return false;
}

function rankPressure(level: NoraPressureLevel) {
  switch (level) {
    case "high":
      return 3;
    case "medium":
      return 2;
    default:
      return 1;
  }
}

function rankServiceLoad(load: NoraServiceLoad) {
  switch (load) {
    case "critical":
      return 4;
    case "busy":
      return 3;
    case "steady":
      return 2;
    default:
      return 1;
  }
}

function pickPrimaryAreaPressure(
  areas: NoraOperationalAreaPressure[],
): NoraOperationalAreaPressure | null {
  if (!Array.isArray(areas) || !areas.length) return null;

  return [...areas].sort((a, b) => {
    const rankDiff = rankPressure(b.level) - rankPressure(a.level);
    if (rankDiff !== 0) return rankDiff;
    return String(a.area || "").localeCompare(String(b.area || ""));
  })[0] || null;
}

function buildServiceLoadReason(
  serviceLoad: NoraServiceLoad,
  primaryArea: NoraOperationalAreaPressure | null,
) {
  switch (serviceLoad) {
    case "critical":
      return primaryArea
        ? `Il servizio è in carico critico e ${primaryArea.area} risulta il punto più sensibile del momento.`
        : "Il servizio è in carico critico e richiede presidio immediato.";
    case "busy":
      return primaryArea
        ? `Il servizio è alto e ${primaryArea.area} merita attenzione prioritaria.`
        : "Il servizio è alto e va tenuto ordinato sui punti più delicati.";
    case "steady":
      return "Il servizio è regolare, ma conviene presidiare i punti che possono salire di pressione.";
    default:
      return "Il quadro è stabile e non emergono segnali forti di pressione.";
  }
}

function buildAreaReason(area: NoraOperationalAreaPressure) {
  if (area.level === "high") {
    return `${area.area} è il punto più sotto pressione adesso: ${area.reason}.`;
  }

  return `${area.area} è l'area che merita il primo presidio: ${area.reason}.`;
}

function buildWaitingReason(todayStatus?: TodayOperationalStatusLike) {
  const waitingCount = asNumber(todayStatus?.waitingCount);
  const waitingGuests = asNumber(todayStatus?.waitingGuests);

  if (waitingCount > 0 && waitingGuests > 0) {
    return `La lista d'attesa sta pesando sul servizio: ${waitingCount} richieste per circa ${waitingGuests} ospiti.`;
  }

  if (waitingCount > 0) {
    return `La lista d'attesa è un punto da presidiare: ${waitingCount} richieste aperte.`;
  }

  return "La lista d'attesa sta diventando un punto sensibile del servizio.";
}

function buildIssuesReason(issues: string[]) {
  const firstIssue = String(issues[0] || "").trim();
  if (!firstIssue) {
    return "Ci sono criticità operative aperte che possono sporcare il turno.";
  }

  return `La criticità più visibile adesso è questa: ${firstIssue}`;
}

function buildSpecialNotesReason(todayStatus?: TodayOperationalStatusLike) {
  const specialNotes = Array.isArray(todayStatus?.specialNotes)
    ? todayStatus?.specialNotes || []
    : [];

  if (!specialNotes.length) {
    return "Ci sono note operative sensibili da presidiare meglio adesso.";
  }

  const firstNote = specialNotes[0];
  const areaPart = firstNote?.area ? ` in ${firstNote.area}` : "";
  const timePart = firstNote?.time ? ` alle ${firstNote.time}` : "";
  const paxPart =
    typeof firstNote?.pax === "number" && Number.isFinite(firstNote.pax)
      ? ` per ${firstNote.pax} pax`
      : "";

  return `Ci sono note sensibili da tenere sotto controllo${timePart}${areaPart}${paxPart}.`;
}

function buildStableReason(
  serviceLoad: NoraServiceLoad,
  area: NoraOperationalAreaPressure | null,
) {
  if (serviceLoad === "steady" && area) {
    return `${area.area} è il punto più vivo del momento, ma il quadro resta gestibile.`;
  }

  if (serviceLoad === "steady") {
    return "Il turno è regolare e non emergono criticità forti, ma conviene tenere ordine sui controlli di base.";
  }

  return "Al momento non vedo una criticità dominante: il quadro sembra sotto controllo.";
}

function buildNextActionForArea(area: NoraOperationalAreaPressure) {
  if (area.level === "high") {
    return `Parti da ${area.area}, verifica tenuta tavoli, arrivi e distribuzione del carico prima di allargarti al resto del servizio.`;
  }

  return `Presidia prima ${area.area} e verifica che il carico resti distribuito senza accumuli sulla fascia più viva.`;
}

function buildNextActionForWaiting(todayStatus?: TodayOperationalStatusLike) {
  const waitingCount = asNumber(todayStatus?.waitingCount);

  if (waitingCount >= 4) {
    return "Controlla subito la lista d'attesa e valuta se redistribuire gli ingressi sulle aree o sulle fasce meno tese.";
  }

  return "Dai priorità alla lista d'attesa e verifica se conviene alleggerire il punto più carico prima che salga di pressione.";
}

function buildNextActionForIssues() {
  return "Controlla prima le criticità aperte e chiudi il punto che impatta di più il servizio in corso.";
}

function buildNextActionForSpecialNotes(todayStatus?: TodayOperationalStatusLike) {
  const specialNotes = Array.isArray(todayStatus?.specialNotes)
    ? todayStatus?.specialNotes || []
    : [];

  const noteWithArea = specialNotes.find((x) => String(x?.area || "").trim());

  if (noteWithArea?.area) {
    return `Passa prima sulle prenotazioni con note sensibili, soprattutto in ${noteWithArea.area}, e verifica che il reparto sia pronto.`;
  }

  return "Passa prima sulle prenotazioni con note sensibili e verifica che richieste speciali e accoglienza siano coperte bene.";
}

function buildStableNextAction(
  serviceLoad: NoraServiceLoad,
  primaryArea: NoraOperationalAreaPressure | null,
  uiContext?: AssistantUiContext | null,
) {
  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);

  if (primaryArea) {
    return `Tieni d'occhio ${primaryArea.area} come primo punto di controllo e poi continua con il monitoraggio ordinato del servizio.`;
  }

  if (moduleKey === "service_start" || pageKey === "service_start") {
    return "Parti dai controlli base di apertura e verifica il primo punto che può rallentare il servizio.";
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return "Continua dal quadro generale e presidia il primo segnale che cambia direzione al turno.";
  }

  if (serviceLoad === "steady") {
    return "Tieni ordinati i controlli principali e monitora se una fascia o un'area iniziano a salire di pressione.";
  }

  return "Continua con il presidio ordinato del turno, senza aprire controlli inutili finché il quadro resta stabile.";
}

function resolvePriorityFromSignals(args: {
  operationalSignals: NoraOperationalSignals;
  primaryArea: NoraOperationalAreaPressure | null;
}) {
  const { operationalSignals, primaryArea } = args;

  if (operationalSignals.serviceLoad === "critical") return "urgent" as const;

  if (primaryArea?.level === "high") return "urgent" as const;

  if (operationalSignals.waitingPressure === "high") return "urgent" as const;

  if (
    operationalSignals.serviceLoad === "busy" ||
    primaryArea?.level === "medium" ||
    operationalSignals.waitingPressure === "medium" ||
    operationalSignals.specialNotesPressure === "high" ||
    operationalSignals.openIssues.length > 0
  ) {
    return "attention" as const;
  }

  return "stable" as const;
}

function buildPriorityLabel(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
  focusKind: NoraOperationalGroundingFocusKind,
  primaryFocus: string | null,
) {
  switch (priorityLevel) {
    case "urgent":
      switch (focusKind) {
        case "area":
          return primaryFocus
            ? `Priorità urgente: presidio ${primaryFocus}`
            : "Priorità urgente: presidio servizio";
        case "waiting":
          return "Priorità urgente: lista d'attesa";
        case "issues":
          return "Priorità urgente: criticità aperte";
        case "special_notes":
          return "Priorità urgente: note sensibili";
        default:
          return "Priorità urgente: tenuta del servizio";
      }

    case "attention":
      switch (focusKind) {
        case "area":
          return primaryFocus
            ? `Attenzione prioritaria: ${primaryFocus}`
            : "Attenzione prioritaria: area operativa";
        case "waiting":
          return "Attenzione prioritaria: lista d'attesa";
        case "issues":
          return "Attenzione prioritaria: criticità aperte";
        case "special_notes":
          return "Attenzione prioritaria: note sensibili";
        default:
          return "Attenzione prioritaria: equilibrio servizio";
      }

    default:
      return "Quadro stabile: presidio ordinato";
  }
}

function resolveFocusKind(args: {
  operationalSignals: NoraOperationalSignals;
  primaryArea: NoraOperationalAreaPressure | null;
}) {
  const { operationalSignals, primaryArea } = args;

  if (operationalSignals.serviceLoad === "critical") {
    if (primaryArea?.level === "high") return "area" as const;
    if (operationalSignals.waitingPressure === "high") return "waiting" as const;
    if (operationalSignals.openIssues.length > 0) return "issues" as const;
    return "service_load" as const;
  }

  if (primaryArea?.level === "high") return "area" as const;
  if (operationalSignals.waitingPressure === "high") return "waiting" as const;
  if (operationalSignals.openIssues.length > 0) return "issues" as const;
  if (operationalSignals.specialNotesPressure === "high") {
    return "special_notes" as const;
  }
  if (primaryArea?.level === "medium") return "area" as const;
  if (operationalSignals.waitingPressure === "medium") return "waiting" as const;
  if (operationalSignals.specialNotesPressure === "medium") {
    return "special_notes" as const;
  }
  if (rankServiceLoad(operationalSignals.serviceLoad) >= 2) {
    return "service_load" as const;
  }

  return "stability" as const;
}

function buildGroundingFacts(args: {
  operationalSignals: NoraOperationalSignals;
  primaryArea: NoraOperationalAreaPressure | null;
  todayStatus?: TodayOperationalStatusLike;
}) {
  const { operationalSignals, primaryArea, todayStatus } = args;
  const facts: string[] = [];

  facts.push(`service_load=${operationalSignals.serviceLoad}`);

  if (primaryArea?.area) {
    facts.push(`primary_area=${primaryArea.area}`);
    facts.push(`primary_area_level=${primaryArea.level}`);
    facts.push(`primary_area_reason=${primaryArea.reason}`);
  }

  if (operationalSignals.waitingPressure !== "low") {
    facts.push(`waiting_pressure=${operationalSignals.waitingPressure}`);
  }

  if (operationalSignals.specialNotesPressure !== "low") {
    facts.push(`special_notes_pressure=${operationalSignals.specialNotesPressure}`);
  }

  if (Array.isArray(todayStatus?.specialNotes) && todayStatus?.specialNotes?.length) {
    facts.push(`special_notes_count=${todayStatus?.specialNotes.length}`);
  }

  if (operationalSignals.openIssues.length > 0) {
    facts.push(`open_issues_count=${operationalSignals.openIssues.length}`);
    facts.push(`first_issue=${operationalSignals.openIssues[0]}`);
  }

  return facts;
}

function buildPromptBlock(args: {
  priorityLabel: string;
  primaryFocus: string | null;
  reasonLine: string | null;
  nextActionLine: string | null;
  groundingFacts: string[];
}) {
  const lines: string[] = [];

  lines.push("OPERATIONAL_ANSWER_GROUNDING");
  lines.push("- Usa questa base come regia operativa proprietaria già ordinata da WePAX.");
  lines.push("- Non ribaltare la priorità salvo contraddizioni evidenti nei dati.");
  lines.push("- Puoi rifinire il tono, ma non perdere la sostanza operativa.");

  lines.push(`PRIORITA_BASE: ${args.priorityLabel}`);
  lines.push(`FOCUS_PRINCIPALE: ${args.primaryFocus || "presidio generale"}`);

  if (args.reasonLine) {
    lines.push(`PERCHE_ADESSO: ${args.reasonLine}`);
  }

  if (args.nextActionLine) {
    lines.push(`PROSSIMA_AZIONE_UTILE: ${args.nextActionLine}`);
  }

  if (args.groundingFacts.length) {
    lines.push("FACTS");
    for (const fact of args.groundingFacts) {
      lines.push(`- ${fact}`);
    }
  }

  return lines.join("\n");
}

export function buildOperationalAnswerGrounding(args: {
  brainDecision?: NoraBrainDecision | null;
  operationalSignals?: NoraOperationalSignals | null;
  todayStatus?: TodayOperationalStatusLike;
  uiContext?: AssistantUiContext | null;
}): NoraOperationalAnswerGrounding {
  const brainDecision = args.brainDecision ?? null;
  const operationalSignalsInput = args.operationalSignals ?? null;
  const todayStatus = args.todayStatus ?? null;
  const uiContext = args.uiContext ?? null;

  const fallback: NoraOperationalAnswerGrounding = {
    shouldUse: false,
    priorityLevel: "stable",
    priorityLabel: "Quadro stabile: presidio ordinato",
    focusKind: "stability",
    primaryFocus: null,
    reasonLine: null,
    nextActionLine: null,
    groundedSummary: "",
    groundedAnswer: "",
    groundingFacts: [],
    promptBlock: "",
  };

  if (
    !operationalSignalsInput ||
    !shouldUseOperationalGrounding({
      brainDecision,
      operationalSignals: operationalSignalsInput,
    })
  ) {
    return fallback;
  }

  const operationalSignals: NoraOperationalSignals = operationalSignalsInput;

  const primaryArea = pickPrimaryAreaPressure(operationalSignals.areaPressure);
  const focusKind = resolveFocusKind({
    operationalSignals,
    primaryArea,
  });

  const priorityLevel = resolvePriorityFromSignals({
    operationalSignals,
    primaryArea,
  });

 let primaryFocus!: string | null;
let reasonLine!: string | null;
let nextActionLine!: string | null;

  switch (focusKind) {
    case "area":
      primaryFocus = primaryArea?.area || null;
      reasonLine = primaryArea
        ? buildAreaReason(primaryArea)
        : buildServiceLoadReason(operationalSignals.serviceLoad, primaryArea);
      nextActionLine = primaryArea
        ? buildNextActionForArea(primaryArea)
        : buildStableNextAction(
            operationalSignals.serviceLoad,
            primaryArea,
            uiContext,
          );
      break;

    case "waiting":
      primaryFocus = "lista d'attesa";
      reasonLine = buildWaitingReason(todayStatus);
      nextActionLine = buildNextActionForWaiting(todayStatus);
      break;

    case "issues":
      primaryFocus = "criticità aperte";
      reasonLine = buildIssuesReason(operationalSignals.openIssues);
      nextActionLine = buildNextActionForIssues();
      break;

    case "special_notes":
      primaryFocus = "note sensibili";
      reasonLine = buildSpecialNotesReason(todayStatus);
      nextActionLine = buildNextActionForSpecialNotes(todayStatus);
      break;

    case "service_load":
      primaryFocus = primaryArea?.area || "tenuta del servizio";
      reasonLine = buildServiceLoadReason(operationalSignals.serviceLoad, primaryArea);
      nextActionLine = primaryArea
        ? buildNextActionForArea(primaryArea)
        : buildStableNextAction(
            operationalSignals.serviceLoad,
            primaryArea,
            uiContext,
          );
      break;

    default:
      primaryFocus = primaryArea?.area || null;
      reasonLine = buildStableReason(operationalSignals.serviceLoad, primaryArea);
      nextActionLine = buildStableNextAction(
        operationalSignals.serviceLoad,
        primaryArea,
        uiContext,
      );
      break;
  }

  const priorityLabel = buildPriorityLabel(
    priorityLevel,
    focusKind,
    primaryFocus,
  );

  const groundingFacts = buildGroundingFacts({
    operationalSignals,
    primaryArea,
    todayStatus,
  });

  const groundedSummary = [
    priorityLabel,
    reasonLine,
    nextActionLine,
  ]
    .filter(Boolean)
    .join(" ");

  const groundedAnswer = [
    priorityLabel,
    reasonLine,
    nextActionLine ? `Prossima mossa utile: ${nextActionLine}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptBlock = buildPromptBlock({
    priorityLabel,
    primaryFocus,
    reasonLine,
    nextActionLine,
    groundingFacts,
  });

  return {
    shouldUse: true,
    priorityLevel,
    priorityLabel,
    focusKind,
    primaryFocus,
    reasonLine,
    nextActionLine,
    groundedSummary,
    groundedAnswer,
    groundingFacts,
    promptBlock,
  };
}