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
import type {
  OperationalDayMemoryRiskPromotion,
  ServiceStartMemorySummary,
} from "./assistant_memory_context";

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

export type NoraOperationalVoiceProfileId =
  | "service_opening"
  | "live_coordination"
  | "service_closing"
  | "waiting_flow"
  | "sensitive_attention"
  | "issue_control"
  | "general_operational";

export type NoraOperationalVoiceCadence =
  | "opening_brief"
  | "live_regia"
  | "closing_clean"
  | "flow_control"
  | "sensitive_service"
  | "issue_first"
  | "steady_operational";

export type NoraMemoryDayRiskGroundingMode =
  | "none"
  | "reinforcement"
  | "turn_regia";

export type NoraOperationalVoiceMemory = {
  lastProfile?: NoraOperationalVoiceProfileId | null;
  lastCadence?: NoraOperationalVoiceCadence | null;
  lastLead?: string | null;
  lastActionFrame?: string | null;
  lastModuleKey?: string | null;
  lastPageKey?: string | null;
  lastFocusKind?: NoraOperationalGroundingFocusKind | null;
  lastPrimaryFocus?: string | null;
  updatedAt?: number | null;
};

export type NoraOperationalAnswerGrounding = {
  shouldUse: boolean;
  priorityLevel: NoraOperationalAnswerPriorityLevel;
  priorityLabel: string;
  focusKind: NoraOperationalGroundingFocusKind;
  primaryFocus: string | null;
  reasonLine: string | null;
  riskLine: string | null;
  nextActionLine: string | null;
  afterThisLine: string | null;
  moduleContextLine: string | null;
  voiceProfileId: NoraOperationalVoiceProfileId;
  voiceCadence: NoraOperationalVoiceCadence;
  voiceLeadLine: string | null;
  voiceActionFrameLine: string | null;
  voiceMemoryHit: boolean;
  leadRotationApplied: boolean;
  leadRotationReason: string | null;
  memoryDayRiskUsed: boolean;
  memoryDayRiskGroundingMode: NoraMemoryDayRiskGroundingMode;
  memoryDayRiskSource: string | null;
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

type NoraOperationalVoiceProfile = {
  voiceProfileId: NoraOperationalVoiceProfileId;
  voiceCadence: NoraOperationalVoiceCadence;
  leadLine: string | null;
  leadCandidates: string[];
  actionFrameLine: string | null;
};

type NoraOperationalLeadRotationResult = {
  leadLine: string | null;
  voiceMemoryHit: boolean;
  rotationApplied: boolean;
  rotationReason: string | null;
};

const OPERATIONAL_VOICE_MEMORY_TTL_MS = 90_000;

function asNumber(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function normalizeLeadCandidates(candidates: Array<string | null | undefined>) {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of candidates) {
    const value = String(raw || "").trim();
    if (!value) continue;
    const key = safeLower(value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }

  return out;
}

function hasStrongOperationalLane(
  brainDecision: NoraBrainDecision | null | undefined,
) {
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

  return (
    [...areas].sort((a, b) => {
      const rankDiff = rankPressure(b.level) - rankPressure(a.level);
      if (rankDiff !== 0) return rankDiff;
      return String(a.area || "").localeCompare(String(b.area || ""));
    })[0] || null
  );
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
  todayStatus?: TodayOperationalStatusLike,
) {
  const waitingCount = asNumber(todayStatus?.waitingCount);
  const specialNotesCount = Array.isArray(todayStatus?.specialNotes)
    ? todayStatus?.specialNotes.length
    : 0;

  if (serviceLoad === "steady" && area) {
    return `Non vedo una criticità forte aperta adesso. Il punto più vivo resta ${area.area}, ma il quadro è ancora gestibile.`;
  }

  if (waitingCount > 0) {
    return `Non vedo una criticità forte aperta adesso. Il primo controllo utile è capire se la lista d'attesa resta davvero fluida su ${waitingCount} richieste ancora presenti.`;
  }

  if (specialNotesCount > 0) {
    return `Non vedo una criticità forte aperta adesso. Il punto più delicato da non perdere sono le note sensibili ancora vive nel turno.`;
  }

  if (serviceLoad === "steady") {
    return "Non vedo una criticità forte aperta adesso. Il turno è regolare, ma va tenuto pulito sui primi controlli utili.";
  }

  return "In questo momento non emerge una criticità dominante. Il quadro è sotto controllo, ma conviene restare presenti sul primo segnale che cambia ritmo al servizio.";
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

function buildStableConcreteCheck(args: {
  serviceLoad: NoraServiceLoad;
  primaryArea: NoraOperationalAreaPressure | null;
  todayStatus?: TodayOperationalStatusLike;
  uiContext?: AssistantUiContext | null;
  serviceStartSummary?: ServiceStartMemorySummary | null;
}) {
  const {
    serviceLoad,
    primaryArea,
    todayStatus,
    uiContext,
    serviceStartSummary,
  } = args;

  const waitingCount = asNumber(todayStatus?.waitingCount);
  const specialNotes = Array.isArray(todayStatus?.specialNotes)
    ? todayStatus?.specialNotes || []
    : [];
  const specialNotesCount = specialNotes.length;

  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);

  if (moduleKey === "service_start" || pageKey === "service_start") {
    if (serviceStartSummary?.toolKoCount && serviceStartSummary.toolKoCount > 0) {
      return serviceStartSummary.toolKoCount === 1
        ? "chiudere la criticita strumenti rimasta aperta prima di allargarti al resto"
        : `chiudere le ${serviceStartSummary.toolKoCount} criticita strumenti rimaste aperte prima di allargarti al resto`;
    }

    if (
      serviceStartSummary?.openingChecklistStatus &&
      serviceStartSummary.openingChecklistStatus !== "completed"
    ) {
      return "chiudere bene la checklist HACCP di apertura prima di considerare pulita la partenza";
    }

    if (serviceStartSummary?.missingAssetCount && serviceStartSummary.missingAssetCount > 0) {
      return serviceStartSummary.missingAssetCount === 1
        ? "recuperare la temperatura HACCP mancante prima di partire davvero"
        : `recuperare le ${serviceStartSummary.missingAssetCount} temperature HACCP mancanti prima di partire davvero`;
    }

    if (
      serviceStartSummary?.outOfRangeAssetCount &&
      serviceStartSummary.outOfRangeAssetCount > 0
    ) {
      return serviceStartSummary.outOfRangeAssetCount === 1
        ? "verificare subito l'asset HACCP fuori range prima di allargarti ad altro"
        : `verificare subito i ${serviceStartSummary.outOfRangeAssetCount} asset HACCP fuori range prima di allargarti ad altro`;
    }
  }

  if (waitingCount > 0) {
    return waitingCount >= 3
      ? "verificare se la lista d'attesa sta ancora scorrendo bene e se conviene alleggerire gli ingressi"
      : "verificare che la lista d'attesa resti fluida senza iniziare a sporcare gli ingressi";
  }

  if (specialNotesCount > 0) {
    const noteWithArea = specialNotes.find((x) => String(x?.area || "").trim());
    if (noteWithArea?.area) {
      return `ricontrollare le note sensibili ancora vive, soprattutto in ${noteWithArea.area}`;
    }

    return "ricontrollare le note sensibili ancora vive prima che si trasformino in errore operativo";
  }

  if (primaryArea?.area) {
    return `fare un passaggio rapido su ${primaryArea.area} per capire se resta davvero sotto controllo`;
  }

  if (moduleKey === "service_start" || pageKey === "service_start") {
    return "chiudere bene i controlli base di apertura e vedere se si sta formando un punto di pressione da prendere subito";
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return "guardare se ci sono attese, note sensibili o aree che stanno cambiando equilibrio nel turno";
  }

  if (serviceLoad === "steady") {
    return "verificare se ci sono attese, note sensibili o aree che stanno iniziando a salire di pressione";
  }

  return "fare un giro rapido su attese, note sensibili e area più viva per confermare che il quadro regga davvero";
}

function buildStableNextAction(
  serviceLoad: NoraServiceLoad,
  primaryArea: NoraOperationalAreaPressure | null,
  todayStatus?: TodayOperationalStatusLike,
  uiContext?: AssistantUiContext | null,
  serviceStartSummary?: ServiceStartMemorySummary | null,
) {
  const concreteCheck = buildStableConcreteCheck({
    serviceLoad,
    primaryArea,
    todayStatus,
    uiContext,
    serviceStartSummary,
  });

  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);

  if (moduleKey === "service_start" || pageKey === "service_start") {
    return `Il primo controllo utile adesso è ${concreteCheck}.`;
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return `Dal cockpit il primo controllo utile è ${concreteCheck}.`;
  }

  return `Il primo controllo utile adesso è ${concreteCheck}.`;
}

function buildRiskLine(args: {
  focusKind: NoraOperationalGroundingFocusKind;
  priorityLevel: NoraOperationalAnswerPriorityLevel;
  operationalSignals: NoraOperationalSignals;
  primaryArea: NoraOperationalAreaPressure | null;
  todayStatus?: TodayOperationalStatusLike;
  uiContext?: AssistantUiContext | null;
  serviceStartSummary?: ServiceStartMemorySummary | null;
}) {
  const {
    focusKind,
    priorityLevel,
    operationalSignals,
    primaryArea,
    todayStatus,
    uiContext,
    serviceStartSummary,
  } = args;
  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);

  if (priorityLevel === "stable") {
    if (moduleKey === "service_start" || pageKey === "service_start") {
      if (serviceStartSummary?.toolKoCount && serviceStartSummary.toolKoCount > 0) {
        return serviceStartSummary.toolKoCount === 1
          ? "Il rischio adesso è lasciare una criticità strumenti aperta e trovartela addosso appena il servizio accelera."
          : "Il rischio adesso è lasciare aperte criticità strumenti che sembrano piccole e poi ti rallentano appena il servizio accelera.";
      }

      if (
        serviceStartSummary?.openingChecklistStatus &&
        serviceStartSummary.openingChecklistStatus !== "completed"
      ) {
        return "Il rischio adesso è considerare chiusa la partenza con HACCP ancora aperto e rincorrere il problema dopo.";
      }

      if (
        (serviceStartSummary?.missingAssetCount || 0) > 0 ||
        (serviceStartSummary?.outOfRangeAssetCount || 0) > 0
      ) {
        return "Il rischio adesso è partire con un controllo HACCP ancora sporco e accorgertene quando il turno è già entrato nel vivo.";
      }
    }

    const waitingCount = asNumber(todayStatus?.waitingCount);
    const specialNotesCount = Array.isArray(todayStatus?.specialNotes)
      ? todayStatus?.specialNotes.length
      : 0;

    if (waitingCount > 0) {
      return "Il rischio non è una criticità aperta forte, ma lasciar sporcare gli ingressi da attese che sembrano piccole e poi si accumulano.";
    }

    if (specialNotesCount > 0) {
      return "Il rischio non è il volume del turno, ma perdere un dettaglio sensibile e accorgersene tardi.";
    }

    if (primaryArea?.area) {
      return `Il rischio adesso è abbassare troppo presto l'attenzione su ${primaryArea.area} e vedere il carico salire quando il turno sembra ancora tranquillo.`;
    }

    return "Il rischio adesso non è una criticità forte aperta, ma accorgersi tardi del primo segnale che cambia ritmo al servizio.";
  }

  switch (focusKind) {
    case "area":
      return primaryArea?.level === "high"
        ? `Se non la presidi subito, ${primaryArea.area} può trascinare ritardi, accumuli e perdita di ritmo anche sul resto del servizio.`
        : `Se la lasci crescere, ${primaryArea?.area || "l'area più viva"} può diventare il primo punto di squilibrio del turno.`;

    case "waiting": {
      const waitingCount = asNumber(todayStatus?.waitingCount);
      return waitingCount >= 4
        ? "Se la lista d'attesa resta ferma, rischi di creare pressione inutile su accoglienza, tempi percepiti e redistribuzione dei flussi."
        : "Se non la gestisci adesso, la lista d'attesa può sporcare il ritmo del servizio e complicare gli ingressi successivi.";
    }

    case "issues":
      return operationalSignals.openIssues.length > 1
        ? "Se lasci aperte queste criticità, rischiano di sommarsi e togliere pulizia operativa proprio nella fase più delicata del turno."
        : "Se questa criticità resta aperta, può disturbare il servizio più del necessario e generare lavoro correttivo dopo.";

    case "special_notes":
      return "Se le note sensibili non vengono presidiate bene, rischi errore operativo, accoglienza debole o richieste gestite in ritardo.";

    case "service_load":
      return "Se il carico resta senza un punto di presidio chiaro, il servizio può perdere ordine e diventare reattivo invece che guidato.";

    default:
      return "Il rischio principale è abbassare troppo presto l'attenzione e accorgersi tardi del primo segnale che cambia il turno.";
  }
}

function buildAfterThisLine(args: {
  focusKind: NoraOperationalGroundingFocusKind;
  serviceLoad: NoraServiceLoad;
  primaryArea: NoraOperationalAreaPressure | null;
  todayStatus?: TodayOperationalStatusLike;
  uiContext?: AssistantUiContext | null;
  serviceStartSummary?: ServiceStartMemorySummary | null;
}) {
  const {
    focusKind,
    serviceLoad,
    primaryArea,
    todayStatus,
    uiContext,
    serviceStartSummary,
  } = args;
  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);

  if (focusKind === "area" && primaryArea?.area) {
    return `Subito dopo, riallinea il quadro generale e verifica se ci sono riflessi su attese, arrivi o altre aree vicine a ${primaryArea.area}.`;
  }

  if (focusKind === "waiting") {
    return "Subito dopo, ricontrolla area più carica e fascia più viva per capire se la pressione si è davvero abbassata.";
  }

  if (focusKind === "issues") {
    return "Subito dopo, verifica che la criticità chiusa non abbia lasciato effetti su sala, tempi o organizzazione del reparto.";
  }

  if (focusKind === "special_notes") {
    return "Subito dopo, torna sul flusso generale e controlla che accoglienza, richieste speciali e reparto siano allineati.";
  }

  if (moduleKey === "service_start" || pageKey === "service_start") {
    if (
      serviceStartSummary?.toolKoCount === 0 &&
      serviceStartSummary?.openingChecklistStatus === "completed" &&
      (serviceStartSummary?.missingAssetCount || 0) === 0 &&
      (serviceStartSummary?.outOfRangeAssetCount || 0) === 0
    ) {
      return "Subito dopo, passa a sala e briefing e verifica che la partenza resti pulita anche quando il pre-servizio si muove davvero.";
    }

    return "Subito dopo, passa al controllo successivo di apertura e verifica se il quadro resta pulito anche sul resto del pre-servizio.";
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return "Subito dopo, torna sul cockpit e verifica se il segnale dominante resta lo stesso o se si stanno muovendo attese, note sensibili o aree vive.";
  }

  if (moduleKey === "service_end" || pageKey === "service_end") {
    return "Subito dopo, chiudi il giro sui punti rimasti aperti e lascia chiaro cosa va ricordato o ripreso nel turno dopo, senza strascichi inutili.";
  }

  if (serviceLoad === "critical" || serviceLoad === "busy") {
    return "Subito dopo, fai un nuovo passaggio rapido sul quadro generale per capire dove si sta spostando la pressione.";
  }

  const waitingCount = asNumber(todayStatus?.waitingCount);
  const specialNotesCount = Array.isArray(todayStatus?.specialNotes)
    ? todayStatus?.specialNotes.length
    : 0;

  if (waitingCount > 0 || specialNotesCount > 0 || primaryArea?.area) {
    return "Subito dopo, ricontrolla se il primo controllo utile ha davvero confermato un quadro pulito oppure se sta emergendo un punto da presidiare meglio anche nel passaggio successivo.";
  }

  return "Subito dopo, resta in monitoraggio normale e tieni chiaro cosa conviene ricordare se il quadro cambia nel passaggio o nel turno dopo.";
}

function buildModuleContextLine(uiContext?: AssistantUiContext | null) {
  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);
  const humanize = (value: string) => {
    if (!value) return "";
    if (value === "staff_schedule" || value === "admin__staff__schedule") return "Turni staff";
    if (value === "service_start") return "Inizio Servizio";
    if (value === "service_end") return "Fine Servizio";
    if (value === "cockpit_live") return "Cockpit Live";
    if (value === "reservations" || value === "prenotazioni") return "Prenotazioni";
    if (value === "tables" || value === "tavoli") return "Tavoli";
    if (value === "floorplan" || value === "table_management") return "Mappa tavoli";
    if (value === "calendar" || value === "calendario") return "Calendario";
    if (value === "checkin") return "Check-in";
    if (value === "events") return "Eventi";
    if (value === "reservation_form") return "Scheda prenotazione";
    if (value === "staff_hub") return "Hub staff";
    if (value === "haccp") return "HACCP";
    if (value === "director") return "Director";
    if (value === "docs") return "Manuale operativo";
    if (value === "setup") return "Impostazioni iniziali";
    return value.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  };

  if (moduleKey === "service_start" || pageKey === "service_start") {
    return "Sei in Inizio Servizio: qui conta partire dal punto che stringe di piu, senza aprire tutto insieme.";
  }

  if (moduleKey === "service_end" || pageKey === "service_end") {
    return "Sei in Fine Servizio: qui conviene chiudere prima ciò che può lasciare strascichi operativi o passaggi sospesi.";
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return "Sei nel Cockpit Live: qui la priorità va letta come punto di regia del turno, non come controllo isolato.";
  }

  if (moduleKey) {
    return `Sei dentro ${humanize(moduleKey)}: la priorità va letta li dentro, senza allargare inutilmente.`;
  }

  if (pageKey) {
    return `Sei dentro ${humanize(pageKey)}: la priorità va letta li dentro, senza allargare inutilmente.`;
  }

  return null;
}

function rankPriorityLevel(level: NoraOperationalAnswerPriorityLevel) {
  switch (level) {
    case "urgent":
      return 3;
    case "attention":
      return 2;
    default:
      return 1;
  }
}

function resolveMemoryDayRiskGroundingMode(args: {
  livePriorityLevel: NoraOperationalAnswerPriorityLevel;
  liveFocusKind: NoraOperationalGroundingFocusKind;
  memoryRisk?: OperationalDayMemoryRiskPromotion | null;
}): NoraMemoryDayRiskGroundingMode {
  const memoryRisk = args.memoryRisk ?? null;
  if (!memoryRisk?.shouldPromote) return "none";

  const liveRank = rankPriorityLevel(args.livePriorityLevel);
  const memoryRank = rankPriorityLevel(memoryRisk.priorityLevel);

  if (memoryRank > liveRank) return "turn_regia";

  if (
    memoryRisk.priorityLevel === "urgent" &&
    args.livePriorityLevel !== "urgent" &&
    (args.liveFocusKind === "stability" ||
      args.liveFocusKind === "service_load")
  ) {
    return "turn_regia";
  }

  if (
    args.livePriorityLevel === "stable" &&
    (args.liveFocusKind === "stability" ||
      args.liveFocusKind === "service_load")
  ) {
    return "turn_regia";
  }

  return "reinforcement";
}

function mergeRiskLineWithMemoryDayRisk(args: {
  liveRiskLine: string | null;
  memoryRisk?: OperationalDayMemoryRiskPromotion | null;
  overrideLiveRisk: boolean;
}) {
  const memoryRisk = args.memoryRisk ?? null;
  if (!memoryRisk?.shouldPromote) return args.liveRiskLine;
  if (args.overrideLiveRisk || !args.liveRiskLine) return memoryRisk.riskLine;

  const sourceProbe = safeLower(
    memoryRisk.sourceTitle || memoryRisk.sourceKind || "",
  );
  if (sourceProbe && safeLower(args.liveRiskLine).includes(sourceProbe)) {
    return args.liveRiskLine;
  }

  return `${args.liveRiskLine} Nota dal diario di oggi: ${memoryRisk.riskLine}`;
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
      return "Quadro stabile: nessuna criticità forte aperta";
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

function buildWaitingLeadCandidates(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
) {
  return priorityLevel === "urgent"
    ? [
        "Qui il punto da governare subito è il flusso ingressi.",
        "Adesso la regia va stretta soprattutto sugli ingressi.",
        "Il primo nodo da tenere in mano qui è il ritmo degli ingressi.",
      ]
    : [
        "Qui terrei il presidio soprattutto sul flusso ingressi.",
        "Qui lavorerei prima sul ritmo degli ingressi.",
        "Qui la leva più utile resta il flusso degli ingressi.",
      ];
}

function buildSensitiveLeadCandidates(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
) {
  return priorityLevel === "urgent"
    ? [
        "Qui serve attenzione di servizio vera, non un controllo di facciata.",
        "Qui conta la precisione di servizio, non la velocità da sola.",
        "Qui il dettaglio operativo pesa subito e va presidiato bene.",
      ]
    : [
        "Qui serve servizio preciso, perché il dettaglio pesa più del volume.",
        "Qui conviene lavorare con precisione, perché il dettaglio fa la differenza.",
        "Qui il servizio va tenuto pulito sui particolari, non solo sui numeri.",
      ];
}

function buildIssueLeadCandidates(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
) {
  return priorityLevel === "urgent"
    ? [
        "Qui la regia giusta è chiudere subito il punto che sporca il turno.",
        "Qui conviene intervenire subito sulla criticità che sta disturbando il turno.",
        "Qui la prima mossa utile è ripulire il nodo che sta pesando davvero.",
      ]
    : [
        "Qui conviene ripulire prima la criticità aperta che pesa di più.",
        "Qui partirei dalla criticità che oggi ti toglie più pulizia operativa.",
        "Qui la prima leva utile è sistemare il nodo aperto più pesante.",
      ];
}

function buildServiceOpeningLeadCandidates(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
) {
  return priorityLevel === "stable"
    ? [
        "In apertura conviene partire dal primo controllo che può davvero rallentarti.",
        "In apertura terrei il passo sui controlli utili, senza aprire fronti inutili.",
        "In apertura lavorerei subito sul primo passaggio che può sporcare la partenza.",
      ]
    : [
        "In apertura non disperderei il controllo: partirei dal punto che può rallentarti subito.",
        "In apertura andrei subito sul passaggio che rischia di frenarti per primo.",
        "In apertura la cosa giusta è stringere prima sul punto che può sporcare la partenza.",
      ];
}

function buildServiceClosingLeadCandidates(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
) {
  return priorityLevel === "urgent"
    ? [
        "In chiusura darei priorità a quello che rischia di lasciarti strascichi subito.",
        "In chiusura chiuderei prima il punto che può restare aperto troppo a lungo.",
        "In chiusura andrei subito su ciò che può lasciarti lavoro sporco dopo.",
      ]
    : [
        "In chiusura conviene lasciare pulito prima il punto che può restare sospeso.",
        "In chiusura partirei dal passaggio che può lasciarti coda operativa.",
        "In chiusura terrei pulito prima il nodo che non deve trascinarsi oltre.",
      ];
}

function buildLiveCoordinationLeadCandidates(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
) {
  return priorityLevel === "urgent"
    ? [
        "Dal cockpit qui farei regia stretta sul punto che sta tirando il servizio.",
        "Dal cockpit la prima regia utile è sul punto che sta trascinando il carico.",
        "Dal cockpit stringerei subito sul segnale che sta guidando davvero il turno.",
      ]
    : [
        "Dal cockpit partirei dal primo controllo che può cambiare il ritmo del turno.",
        "Dal cockpit terrei la regia sul segnale che può smuoverti il quadro prima degli altri.",
        "Dal cockpit controllerei prima il punto che può trasformarsi nella prossima criticità.",
      ];
}

function buildAreaLeadCandidates(args: {
  priorityLevel: NoraOperationalAnswerPriorityLevel;
  primaryFocus: string;
}) {
  const { priorityLevel, primaryFocus } = args;

  return priorityLevel === "urgent"
    ? [
        `Qui il presidio vero parte da ${primaryFocus}.`,
        `Qui la prima regia utile è su ${primaryFocus}.`,
        `Qui adesso non allargherei lo sguardo: partirei da ${primaryFocus}.`,
      ]
    : [
        `Qui terrei ${primaryFocus} come primo punto di regia.`,
        `Qui metterei ${primaryFocus} come primo presidio operativo.`,
        `Qui partirei da ${primaryFocus} prima di riallargare il quadro.`,
      ];
}

function buildGeneralLeadCandidates(
  priorityLevel: NoraOperationalAnswerPriorityLevel,
) {
  return priorityLevel === "urgent"
    ? [
        "Qui serve una regia corta, chiara e subito operativa.",
        "Qui adesso conta una regia stretta e senza dispersioni.",
        "Qui la mossa giusta è una regia rapida e concreta sul primo punto utile.",
      ]
    : [
        "Qui non vedo una criticità forte aperta, quindi partirei dal primo controllo utile vero.",
        "Qui il quadro regge, quindi conviene verificare subito il primo punto che può cambiare ritmo.",
        "Qui lavorerei con ordine sul primo controllo concreto, senza inventare urgenze che adesso non vedo.",
      ];
}

function deriveOperationalVoiceProfile(args: {
  priorityLevel: NoraOperationalAnswerPriorityLevel;
  focusKind: NoraOperationalGroundingFocusKind;
  primaryFocus: string | null;
  uiContext?: AssistantUiContext | null;
}) {
  const { priorityLevel, focusKind, primaryFocus, uiContext } = args;

  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);

  if (focusKind === "waiting") {
    const leadCandidates = buildWaitingLeadCandidates(priorityLevel);
    return {
      voiceProfileId: "waiting_flow",
      voiceCadence: "flow_control",
      leadLine: leadCandidates[0] || null,
      leadCandidates,
      actionFrameLine:
        "Lavora prima sul ritmo di ingresso e solo dopo riallinea il resto del turno.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (focusKind === "special_notes") {
    const leadCandidates = buildSensitiveLeadCandidates(priorityLevel);
    return {
      voiceProfileId: "sensitive_attention",
      voiceCadence: "sensitive_service",
      leadLine: leadCandidates[0] || null,
      leadCandidates,
      actionFrameLine:
        "Presidia prima accoglienza, richieste speciali e preparazione del reparto coinvolto.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (focusKind === "issues") {
    const leadCandidates = buildIssueLeadCandidates(priorityLevel);
    return {
      voiceProfileId: "issue_control",
      voiceCadence: "issue_first",
      leadLine: leadCandidates[0] || null,
      leadCandidates,
      actionFrameLine:
        "Chiudi il nodo principale e poi verifica subito l'effetto sul resto del servizio.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (moduleKey === "service_start" || pageKey === "service_start") {
    const leadCandidates = buildServiceOpeningLeadCandidates(priorityLevel);
    return {
      voiceProfileId: "service_opening",
      voiceCadence: "opening_brief",
      leadLine: leadCandidates[0] || null,
      leadCandidates,
      actionFrameLine:
        "Apri bene il turno sul punto più sensibile e poi allarga il presidio al resto del servizio.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (moduleKey === "service_end" || pageKey === "service_end") {
    const leadCandidates = buildServiceClosingLeadCandidates(priorityLevel);
    return {
      voiceProfileId: "service_closing",
      voiceCadence: "closing_clean",
      leadLine: leadCandidates[0] || null,
      leadCandidates,
      actionFrameLine:
        "Chiudi prima il passaggio più delicato e poi fai un ultimo riallineamento del turno.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    const leadCandidates = buildLiveCoordinationLeadCandidates(priorityLevel);
    return {
      voiceProfileId: "live_coordination",
      voiceCadence: "live_regia",
      leadLine: leadCandidates[0] || null,
      leadCandidates,
      actionFrameLine:
        "Leggi il turno come regia viva: presidia il punto dominante e poi ricontrolla dove si sposta il carico.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (focusKind === "area" && primaryFocus) {
    const leadCandidates = buildAreaLeadCandidates({
      priorityLevel,
      primaryFocus,
    });
    return {
      voiceProfileId: "general_operational",
      voiceCadence: "steady_operational",
      leadLine: leadCandidates[0] || null,
      leadCandidates,
      actionFrameLine:
        "Sistema prima il punto più vivo e solo dopo riallarga lo sguardo sul quadro generale.",
    } satisfies NoraOperationalVoiceProfile;
  }

  const leadCandidates = buildGeneralLeadCandidates(priorityLevel);

  return {
    voiceProfileId: "general_operational",
    voiceCadence: "steady_operational",
    leadLine: leadCandidates[0] || null,
    leadCandidates,
    actionFrameLine:
      "Fai un primo controllo concreto, chiudilo bene e solo dopo riallarga lo sguardo sul resto del turno.",
  } satisfies NoraOperationalVoiceProfile;
}

function isVoiceMemoryFresh(
  voiceMemory?: NoraOperationalVoiceMemory | null,
  now = Date.now(),
) {
  const updatedAt = asNumber(voiceMemory?.updatedAt);
  if (updatedAt <= 0) return false;
  return now - updatedAt <= OPERATIONAL_VOICE_MEMORY_TTL_MS;
}

function isSameOperationalVoiceContext(args: {
  voiceProfile: NoraOperationalVoiceProfile;
  focusKind: NoraOperationalGroundingFocusKind;
  primaryFocus: string | null;
  uiContext?: AssistantUiContext | null;
  voiceMemory?: NoraOperationalVoiceMemory | null;
}) {
  const { voiceProfile, focusKind, primaryFocus, uiContext, voiceMemory } = args;

  const currentModuleKey = safeLower(uiContext?.moduleKey);
  const currentPageKey = safeLower(uiContext?.pageKey);

  const sameProfile =
    safeLower(voiceMemory?.lastProfile) ===
    safeLower(voiceProfile.voiceProfileId);

  const sameCadence =
    safeLower(voiceMemory?.lastCadence) ===
    safeLower(voiceProfile.voiceCadence);

  const sameModule =
    safeLower(voiceMemory?.lastModuleKey) === currentModuleKey;

  const samePage = safeLower(voiceMemory?.lastPageKey) === currentPageKey;

  const sameFocusKind =
    safeLower(voiceMemory?.lastFocusKind) === safeLower(focusKind);

  const samePrimaryFocus =
    safeLower(voiceMemory?.lastPrimaryFocus) === safeLower(primaryFocus);

  if (!sameProfile) return false;
  if (!sameCadence) return false;

  if (sameModule || samePage) return true;
  if (sameFocusKind && samePrimaryFocus) return true;
  if (sameFocusKind && !primaryFocus) return true;

  return false;
}

function pickRotatedOperationalLead(args: {
  voiceProfile: NoraOperationalVoiceProfile;
  focusKind: NoraOperationalGroundingFocusKind;
  primaryFocus: string | null;
  uiContext?: AssistantUiContext | null;
  voiceMemory?: NoraOperationalVoiceMemory | null;
}): NoraOperationalLeadRotationResult {
  const { voiceProfile, focusKind, primaryFocus, uiContext, voiceMemory } = args;

  const leadCandidates = normalizeLeadCandidates([
    voiceProfile.leadLine,
    ...voiceProfile.leadCandidates,
  ]);

  const defaultLead = leadCandidates[0] || null;

  if (!defaultLead) {
    return {
      leadLine: null,
      voiceMemoryHit: false,
      rotationApplied: false,
      rotationReason: null,
    };
  }

  if (!isVoiceMemoryFresh(voiceMemory)) {
    return {
      leadLine: defaultLead,
      voiceMemoryHit: false,
      rotationApplied: false,
      rotationReason: null,
    };
  }

  const sameContext = isSameOperationalVoiceContext({
    voiceProfile,
    focusKind,
    primaryFocus,
    uiContext,
    voiceMemory,
  });

  if (!sameContext) {
    return {
      leadLine: defaultLead,
      voiceMemoryHit: false,
      rotationApplied: false,
      rotationReason: null,
    };
  }

  const lastLead = String(voiceMemory?.lastLead || "").trim();
  if (!lastLead) {
    return {
      leadLine: defaultLead,
      voiceMemoryHit: true,
      rotationApplied: false,
      rotationReason: "same_context_without_last_lead",
    };
  }

  const lastLeadIndex = leadCandidates.findIndex(
    (candidate) => safeLower(candidate) === safeLower(lastLead),
  );

  if (lastLeadIndex < 0) {
    const alternativeLead =
      leadCandidates.find(
        (candidate) => safeLower(candidate) !== safeLower(lastLead),
      ) || defaultLead;

    return {
      leadLine: alternativeLead,
      voiceMemoryHit: true,
      rotationApplied: safeLower(alternativeLead) !== safeLower(defaultLead),
      rotationReason:
        safeLower(alternativeLead) !== safeLower(defaultLead)
          ? "same_context_rotate_from_non_candidate_last_lead"
          : "same_context_default_lead_kept",
    };
  }

  if (leadCandidates.length <= 1) {
    return {
      leadLine: defaultLead,
      voiceMemoryHit: true,
      rotationApplied: false,
      rotationReason: "same_context_single_candidate",
    };
  }

  const rotatedLead =
    leadCandidates[(lastLeadIndex + 1) % leadCandidates.length] || defaultLead;

  if (safeLower(rotatedLead) === safeLower(lastLead)) {
    return {
      leadLine: defaultLead,
      voiceMemoryHit: true,
      rotationApplied: false,
      rotationReason: "same_context_rotation_not_needed",
    };
  }

  return {
    leadLine: rotatedLead,
    voiceMemoryHit: true,
    rotationApplied: true,
    rotationReason: "same_context_rotate_next_candidate",
  };
}

function buildGroundingFacts(args: {
  operationalSignals: NoraOperationalSignals;
  primaryArea: NoraOperationalAreaPressure | null;
  todayStatus?: TodayOperationalStatusLike;
  uiContext?: AssistantUiContext | null;
  voiceProfile: NoraOperationalVoiceProfile;
  voiceLeadLine: string | null;
  voiceMemoryHit: boolean;
  leadRotationApplied: boolean;
  leadRotationReason: string | null;
  memoryDayRisk?: OperationalDayMemoryRiskPromotion | null;
  memoryDayRiskMode: NoraMemoryDayRiskGroundingMode;
}) {
  const {
    operationalSignals,
    primaryArea,
    todayStatus,
    uiContext,
    voiceProfile,
    voiceLeadLine,
    voiceMemoryHit,
    leadRotationApplied,
    leadRotationReason,
    memoryDayRisk,
    memoryDayRiskMode,
  } = args;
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

  if (asNumber(todayStatus?.waitingCount) > 0) {
    facts.push(`waiting_count=${asNumber(todayStatus?.waitingCount)}`);
  }

  if (asNumber(todayStatus?.waitingGuests) > 0) {
    facts.push(`waiting_guests=${asNumber(todayStatus?.waitingGuests)}`);
  }

  if (operationalSignals.openIssues.length > 0) {
    facts.push(`open_issues_count=${operationalSignals.openIssues.length}`);
    facts.push(`first_issue=${operationalSignals.openIssues[0]}`);
  }

  if (safeLower(uiContext?.moduleKey)) {
    facts.push(`ui_module=${safeLower(uiContext?.moduleKey)}`);
  }

  if (safeLower(uiContext?.pageKey)) {
    facts.push(`ui_page=${safeLower(uiContext?.pageKey)}`);
  }

  facts.push(`voice_profile=${voiceProfile.voiceProfileId}`);
  facts.push(`voice_cadence=${voiceProfile.voiceCadence}`);

  if (voiceLeadLine) {
    facts.push(`voice_lead=${voiceLeadLine}`);
  }

  facts.push(`voice_memory_hit=${voiceMemoryHit ? "yes" : "no"}`);
  facts.push(`lead_rotation_applied=${leadRotationApplied ? "yes" : "no"}`);

  if (leadRotationReason) {
    facts.push(`lead_rotation_reason=${leadRotationReason}`);
  }

  if (memoryDayRisk?.shouldPromote) {
    facts.push(...memoryDayRisk.facts);
    facts.push(`memory_day_risk_grounding_mode=${memoryDayRiskMode}`);
  }

  return facts;
}

function buildPromptBlock(args: {
  priorityLabel: string;
  primaryFocus: string | null;
  reasonLine: string | null;
  riskLine: string | null;
  nextActionLine: string | null;
  afterThisLine: string | null;
  moduleContextLine: string | null;
  voiceProfile: NoraOperationalVoiceProfile;
  voiceLeadLine: string | null;
  leadRotationApplied: boolean;
  leadRotationReason: string | null;
  memoryDayRisk?: OperationalDayMemoryRiskPromotion | null;
  memoryDayRiskMode: NoraMemoryDayRiskGroundingMode;
  groundingFacts: string[];
}) {
  const lines: string[] = [];

  lines.push("OPERATIONAL_ANSWER_GROUNDING");
  lines.push("- Usa questa base come regia operativa proprietaria già ordinata da WePAX.");
  lines.push("- Non ribaltare la priorità salvo contraddizioni evidenti nei dati.");
  lines.push("- Puoi rifinire il tono, ma non perdere la sostanza operativa.");
  lines.push("- Mantieni separati: priorità, motivo, rischio, prossima azione, passo successivo.");
  lines.push(
    "- Varia la voce finale in modo coerente con il contesto operativo, ma senza teatralità o frasi decorative.",
  );
  lines.push(
    "- Se il contesto operativo è molto vicino al messaggio precedente, evita di riaprire con lo stesso lead quando hai alternative equivalenti.",
  );
  lines.push(
    "- Se il quadro è stabile, non inventare urgenze: dichiara che non vedi una criticità forte aperta e proponi il primo controllo utile concreto.",
  );

  lines.push(`PRIORITA_BASE: ${args.priorityLabel}`);
  lines.push(`FOCUS_PRINCIPALE: ${args.primaryFocus || "presidio generale"}`);
  lines.push(`VOICE_PROFILE: ${args.voiceProfile.voiceProfileId}`);
  lines.push(`VOICE_CADENCE: ${args.voiceProfile.voiceCadence}`);

  if (args.voiceLeadLine) {
    lines.push(`VOICE_LEAD: ${args.voiceLeadLine}`);
  }

  if (args.voiceProfile.actionFrameLine) {
    lines.push(`VOICE_ACTION_FRAME: ${args.voiceProfile.actionFrameLine}`);
  }

  lines.push(`VOICE_LEAD_ROTATION_APPLIED: ${args.leadRotationApplied ? "yes" : "no"}`);

  if (args.leadRotationReason) {
    lines.push(`VOICE_LEAD_ROTATION_REASON: ${args.leadRotationReason}`);
  }

  if (args.moduleContextLine) {
    lines.push(`CONTESTO_MODULO: ${args.moduleContextLine}`);
  }

  if (args.reasonLine) {
    lines.push(`PERCHE_ADESSO: ${args.reasonLine}`);
  }

  if (args.riskLine) {
    lines.push(`RISCHIO_OPERATIVO: ${args.riskLine}`);
  }

  if (args.nextActionLine) {
    lines.push(`PROSSIMA_AZIONE_UTILE: ${args.nextActionLine}`);
  }

  if (args.afterThisLine) {
    lines.push(`DOPO_QUESTO: ${args.afterThisLine}`);
  }

  if (args.memoryDayRisk?.shouldPromote) {
    lines.push("MEMORY_DAY_RISK_USED: yes");
    lines.push(`MEMORY_DAY_RISK_MODE: ${args.memoryDayRiskMode}`);
    lines.push(`MEMORY_DAY_RISK_NOTE: ${args.memoryDayRisk.promptLine}`);
    if (args.memoryDayRiskMode === "reinforcement") {
      lines.push(
        "MEMORY_DAY_RISK_REGOLA: il live del turno resta la regia; usa il rischio del diario solo come rinforzo operativo, senza ribaltare focus o priorità.",
      );
    } else if (args.memoryDayRiskMode === "turn_regia") {
      lines.push(
        "MEMORY_DAY_RISK_REGOLA: il rischio del diario diventa il primo punto di regia del turno; parti da lì e poi riallarga solo dopo il controllo.",
      );
    }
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
  voiceMemory?: NoraOperationalVoiceMemory | null;
  serviceStartSummary?: ServiceStartMemorySummary | null;
  operationalDayMemoryRisk?: OperationalDayMemoryRiskPromotion | null;
}): NoraOperationalAnswerGrounding {
  const brainDecision = args.brainDecision ?? null;
  const operationalSignalsInput = args.operationalSignals ?? null;
  const todayStatus = args.todayStatus ?? null;
  const uiContext = args.uiContext ?? null;
  const voiceMemory = args.voiceMemory ?? null;
  const serviceStartSummary = args.serviceStartSummary ?? null;
  const operationalDayMemoryRisk = args.operationalDayMemoryRisk ?? null;

  const fallback: NoraOperationalAnswerGrounding = {
    shouldUse: false,
    priorityLevel: "stable",
    priorityLabel: "Quadro stabile: nessuna criticità forte aperta",
    focusKind: "stability",
    primaryFocus: null,
    reasonLine: null,
    riskLine: null,
    nextActionLine: null,
    afterThisLine: null,
    moduleContextLine: null,
    voiceProfileId: "general_operational",
    voiceCadence: "steady_operational",
    voiceLeadLine: null,
    voiceActionFrameLine: null,
    voiceMemoryHit: false,
    leadRotationApplied: false,
    leadRotationReason: null,
    memoryDayRiskUsed: false,
    memoryDayRiskGroundingMode: "none",
    memoryDayRiskSource: null,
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
  const liveFocusKind = resolveFocusKind({
    operationalSignals,
    primaryArea,
  });

  const livePriorityLevel = resolvePriorityFromSignals({
    operationalSignals,
    primaryArea,
  });
  const memoryDayRiskGroundingMode = resolveMemoryDayRiskGroundingMode({
    livePriorityLevel,
    liveFocusKind,
    memoryRisk: operationalDayMemoryRisk,
  });
  const shouldPromoteMemoryDayRisk =
    memoryDayRiskGroundingMode === "turn_regia";
  const focusKind = shouldPromoteMemoryDayRisk
    ? operationalDayMemoryRisk?.focusKind || liveFocusKind
    : liveFocusKind;
  const priorityLevel = shouldPromoteMemoryDayRisk
    ? operationalDayMemoryRisk?.priorityLevel || livePriorityLevel
    : livePriorityLevel;

  let primaryFocus: string | null;
  let reasonLine: string | null;
  let nextActionLine: string | null;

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
            todayStatus,
            uiContext,
            serviceStartSummary,
          );
      break;

    case "waiting":
      primaryFocus = "lista d'attesa";
      reasonLine = buildWaitingReason(todayStatus);
      nextActionLine = buildNextActionForWaiting(todayStatus);
      break;

    case "issues":
      primaryFocus =
        operationalDayMemoryRisk?.shouldPromote && shouldPromoteMemoryDayRisk
          ? operationalDayMemoryRisk.sourceTitle || "criticita del giorno"
          : "criticità aperte";
      reasonLine =
        operationalDayMemoryRisk?.shouldPromote && shouldPromoteMemoryDayRisk
          ? operationalDayMemoryRisk.reasonLine
          : buildIssuesReason(operationalSignals.openIssues);
      nextActionLine =
        operationalDayMemoryRisk?.shouldPromote && shouldPromoteMemoryDayRisk
          ? operationalDayMemoryRisk.nextActionLine
          : buildNextActionForIssues();
      break;

    case "special_notes":
      primaryFocus =
        operationalDayMemoryRisk?.shouldPromote && shouldPromoteMemoryDayRisk
          ? operationalDayMemoryRisk.sourceTitle || "punto sensibile del giorno"
          : "note sensibili";
      reasonLine =
        operationalDayMemoryRisk?.shouldPromote && shouldPromoteMemoryDayRisk
          ? operationalDayMemoryRisk.reasonLine
          : buildSpecialNotesReason(todayStatus);
      nextActionLine =
        operationalDayMemoryRisk?.shouldPromote && shouldPromoteMemoryDayRisk
          ? operationalDayMemoryRisk.nextActionLine
          : buildNextActionForSpecialNotes(todayStatus);
      break;

    case "service_load":
      primaryFocus = primaryArea?.area || "tenuta del servizio";
      reasonLine = buildServiceLoadReason(
        operationalSignals.serviceLoad,
        primaryArea,
      );
      nextActionLine = primaryArea
        ? buildNextActionForArea(primaryArea)
        : buildStableNextAction(
            operationalSignals.serviceLoad,
            primaryArea,
            todayStatus,
            uiContext,
            serviceStartSummary,
          );
      break;

    default:
      primaryFocus = primaryArea?.area || null;
      reasonLine = buildStableReason(
        operationalSignals.serviceLoad,
        primaryArea,
        todayStatus,
      );
      nextActionLine = buildStableNextAction(
        operationalSignals.serviceLoad,
        primaryArea,
        todayStatus,
        uiContext,
        serviceStartSummary,
      );
      break;
  }

  const liveRiskLine = buildRiskLine({
    focusKind,
    priorityLevel,
    operationalSignals,
    primaryArea,
    todayStatus,
    uiContext,
    serviceStartSummary,
  });
  const riskLine = mergeRiskLineWithMemoryDayRisk({
    liveRiskLine,
    memoryRisk: operationalDayMemoryRisk,
    overrideLiveRisk: shouldPromoteMemoryDayRisk,
  });

  const afterThisLine = buildAfterThisLine({
    focusKind,
    serviceLoad: operationalSignals.serviceLoad,
    primaryArea,
    todayStatus,
    uiContext,
    serviceStartSummary,
  });

  const moduleContextLine = buildModuleContextLine(uiContext);

  const priorityLabel = buildPriorityLabel(
    priorityLevel,
    focusKind,
    primaryFocus,
  );

  const voiceProfile = deriveOperationalVoiceProfile({
    priorityLevel,
    focusKind,
    primaryFocus,
    uiContext,
  });

  const leadRotation = pickRotatedOperationalLead({
    voiceProfile,
    focusKind,
    primaryFocus,
    uiContext,
    voiceMemory,
  });

  const voiceLeadLine = leadRotation.leadLine;

  const groundingFacts = buildGroundingFacts({
    operationalSignals,
    primaryArea,
    todayStatus,
    uiContext,
    voiceProfile,
    voiceLeadLine,
    voiceMemoryHit: leadRotation.voiceMemoryHit,
    leadRotationApplied: leadRotation.rotationApplied,
    leadRotationReason: leadRotation.rotationReason,
    memoryDayRisk: operationalDayMemoryRisk,
    memoryDayRiskMode: memoryDayRiskGroundingMode,
  });

  const groundedSummary = [
    priorityLabel,
    voiceLeadLine,
    moduleContextLine,
    reasonLine,
    riskLine,
    nextActionLine,
  ]
    .filter(Boolean)
    .join(" ");

  const groundedAnswer = [
    voiceLeadLine,
    priorityLabel,
    moduleContextLine ? `Contesto: ${moduleContextLine}` : null,
    reasonLine ? `Perché adesso: ${reasonLine}` : null,
    riskLine ? `Rischio operativo: ${riskLine}` : null,
    voiceProfile.actionFrameLine
      ? `Impostazione di regia: ${voiceProfile.actionFrameLine}`
      : null,
    nextActionLine ? `Cosa fare subito: ${nextActionLine}` : null,
    afterThisLine ? `Subito dopo: ${afterThisLine}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptBlock = buildPromptBlock({
    priorityLabel,
    primaryFocus,
    reasonLine,
    riskLine,
    nextActionLine,
    afterThisLine,
    moduleContextLine,
    voiceProfile,
    voiceLeadLine,
    leadRotationApplied: leadRotation.rotationApplied,
    leadRotationReason: leadRotation.rotationReason,
    memoryDayRisk: operationalDayMemoryRisk,
    memoryDayRiskMode: memoryDayRiskGroundingMode,
    groundingFacts,
  });

  return {
    shouldUse: true,
    priorityLevel,
    priorityLabel,
    focusKind,
    primaryFocus,
    reasonLine,
    riskLine,
    nextActionLine,
    afterThisLine,
    moduleContextLine,
    voiceProfileId: voiceProfile.voiceProfileId,
    voiceCadence: voiceProfile.voiceCadence,
    voiceLeadLine,
    voiceActionFrameLine: voiceProfile.actionFrameLine,
    voiceMemoryHit: leadRotation.voiceMemoryHit,
    leadRotationApplied: leadRotation.rotationApplied,
    leadRotationReason: leadRotation.rotationReason,
    memoryDayRiskUsed: memoryDayRiskGroundingMode !== "none",
    memoryDayRiskGroundingMode,
    memoryDayRiskSource:
      operationalDayMemoryRisk?.sourceTitle ||
      operationalDayMemoryRisk?.sourceKind ||
      null,
    groundedSummary,
    groundedAnswer,
    groundingFacts,
    promptBlock,
  };
}
