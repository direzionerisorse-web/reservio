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
  actionFrameLine: string | null;
};

function asNumber(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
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

function buildRiskLine(args: {
  focusKind: NoraOperationalGroundingFocusKind;
  priorityLevel: NoraOperationalAnswerPriorityLevel;
  operationalSignals: NoraOperationalSignals;
  primaryArea: NoraOperationalAreaPressure | null;
  todayStatus?: TodayOperationalStatusLike;
}) {
  const {
    focusKind,
    priorityLevel,
    operationalSignals,
    primaryArea,
    todayStatus,
  } = args;

  if (priorityLevel === "stable") {
    return "Il rischio immediato resta contenuto, ma va evitato che il turno si sporchi per accumulo o ritardi non presidiati.";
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
  uiContext?: AssistantUiContext | null;
}) {
  const { focusKind, serviceLoad, primaryArea, uiContext } = args;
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
    return "Dopo questo, passa ai controlli successivi di apertura senza perdere il ritmo del pre-servizio.";
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return "Dopo questo, torna sul cockpit e verifica se il segnale dominante resta lo stesso o si sta spostando.";
  }

  if (moduleKey === "service_end" || pageKey === "service_end") {
    return "Dopo questo, chiudi il giro sui punti rimasti aperti e lascia il turno senza strascichi inutili.";
  }

  if (serviceLoad === "critical" || serviceLoad === "busy") {
    return "Dopo questo, fai un nuovo passaggio rapido sul quadro generale per capire dove si sta spostando la pressione.";
  }

  return "Dopo questo, continua con il monitoraggio ordinato dei punti base senza aprire controlli inutili.";
}

function buildModuleContextLine(uiContext?: AssistantUiContext | null) {
  const moduleKey = safeLower(uiContext?.moduleKey);
  const pageKey = safeLower(uiContext?.pageKey);

  if (moduleKey === "service_start" || pageKey === "service_start") {
    return "Sei in Inizio Servizio: qui conta partire dal collo di bottiglia più probabile, non aprire tutto insieme.";
  }

  if (moduleKey === "service_end" || pageKey === "service_end") {
    return "Sei in Fine Servizio: qui conviene chiudere prima ciò che può lasciare strascichi operativi o passaggi sospesi.";
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return "Sei nel Cockpit Live: qui la priorità va letta come punto di regia del turno, non come controllo isolato.";
  }

  if (moduleKey) {
    return `Contesto attuale: ${moduleKey}. La priorità va letta dentro questo modulo operativo.`;
  }

  if (pageKey) {
    return `Contesto attuale: ${pageKey}. La priorità va letta dentro questo punto operativo.`;
  }

  return null;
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
    return {
      voiceProfileId: "waiting_flow",
      voiceCadence: "flow_control",
      leadLine:
        priorityLevel === "urgent"
          ? "Qui il punto da governare subito è il flusso ingressi."
          : "Qui terrei il presidio soprattutto sul flusso ingressi.",
      actionFrameLine:
        "Lavora prima sul ritmo di ingresso e solo dopo riallinea il resto del turno.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (focusKind === "special_notes") {
    return {
      voiceProfileId: "sensitive_attention",
      voiceCadence: "sensitive_service",
      leadLine:
        priorityLevel === "urgent"
          ? "Qui serve attenzione di servizio vera, non un controllo di facciata."
          : "Qui serve servizio preciso, perché il dettaglio pesa più del volume.",
      actionFrameLine:
        "Presidia prima accoglienza, richieste speciali e preparazione del reparto coinvolto.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (focusKind === "issues") {
    return {
      voiceProfileId: "issue_control",
      voiceCadence: "issue_first",
      leadLine:
        priorityLevel === "urgent"
          ? "Qui la regia giusta è chiudere subito il punto che sporca il turno."
          : "Qui conviene ripulire prima la criticità aperta che pesa di più.",
      actionFrameLine:
        "Chiudi il nodo principale e poi verifica subito l'effetto sul resto del servizio.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (moduleKey === "service_start" || pageKey === "service_start") {
    return {
      voiceProfileId: "service_opening",
      voiceCadence: "opening_brief",
      leadLine:
        priorityLevel === "stable"
          ? "In apertura conviene partire ordinati dal primo collo di bottiglia probabile."
          : "In apertura non disperderei il controllo: partirei dal punto che può rallentarti subito.",
      actionFrameLine:
        "Apri bene il turno sul punto più sensibile e poi allarga il presidio al resto del servizio.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (moduleKey === "service_end" || pageKey === "service_end") {
    return {
      voiceProfileId: "service_closing",
      voiceCadence: "closing_clean",
      leadLine:
        priorityLevel === "urgent"
          ? "In chiusura darei priorità a quello che rischia di lasciarti strascichi subito."
          : "In chiusura conviene lasciare pulito prima il punto che può restare sospeso.",
      actionFrameLine:
        "Chiudi prima il passaggio più delicato e poi fai un ultimo riallineamento del turno.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (moduleKey === "cockpit_live" || pageKey === "cockpit_live") {
    return {
      voiceProfileId: "live_coordination",
      voiceCadence: "live_regia",
      leadLine:
        priorityLevel === "urgent"
          ? "Dal cockpit qui farei regia stretta sul punto che sta tirando il servizio."
          : "Dal cockpit terrei la regia sul primo segnale che sta spostando pressione.",
      actionFrameLine:
        "Leggi il turno come regia viva: presidia il punto dominante e poi ricontrolla dove si sposta il carico.",
    } satisfies NoraOperationalVoiceProfile;
  }

  if (focusKind === "area" && primaryFocus) {
    return {
      voiceProfileId: "general_operational",
      voiceCadence: "steady_operational",
      leadLine:
        priorityLevel === "urgent"
          ? `Qui il presidio vero parte da ${primaryFocus}.`
          : `Qui terrei ${primaryFocus} come primo punto di regia.`,
      actionFrameLine:
        "Sistema prima il punto più vivo e solo dopo riallarga lo sguardo sul quadro generale.",
    } satisfies NoraOperationalVoiceProfile;
  }

  return {
    voiceProfileId: "general_operational",
    voiceCadence: "steady_operational",
    leadLine:
      priorityLevel === "urgent"
        ? "Qui serve una regia corta, chiara e subito operativa."
        : "Qui conviene una regia ordinata, senza disperdere l'attenzione.",
    actionFrameLine:
      "Prendi il primo punto utile, sistemalo bene e poi continua con un controllo pulito del servizio.",
  } satisfies NoraOperationalVoiceProfile;
}

function buildGroundingFacts(args: {
  operationalSignals: NoraOperationalSignals;
  primaryArea: NoraOperationalAreaPressure | null;
  todayStatus?: TodayOperationalStatusLike;
  uiContext?: AssistantUiContext | null;
  voiceProfile: NoraOperationalVoiceProfile;
}) {
  const { operationalSignals, primaryArea, todayStatus, uiContext, voiceProfile } =
    args;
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

  if (safeLower(uiContext?.moduleKey)) {
    facts.push(`ui_module=${safeLower(uiContext?.moduleKey)}`);
  }

  if (safeLower(uiContext?.pageKey)) {
    facts.push(`ui_page=${safeLower(uiContext?.pageKey)}`);
  }

  facts.push(`voice_profile=${voiceProfile.voiceProfileId}`);
  facts.push(`voice_cadence=${voiceProfile.voiceCadence}`);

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

  lines.push(`PRIORITA_BASE: ${args.priorityLabel}`);
  lines.push(`FOCUS_PRINCIPALE: ${args.primaryFocus || "presidio generale"}`);
  lines.push(`VOICE_PROFILE: ${args.voiceProfile.voiceProfileId}`);
  lines.push(`VOICE_CADENCE: ${args.voiceProfile.voiceCadence}`);

  if (args.voiceProfile.leadLine) {
    lines.push(`VOICE_LEAD: ${args.voiceProfile.leadLine}`);
  }

  if (args.voiceProfile.actionFrameLine) {
    lines.push(`VOICE_ACTION_FRAME: ${args.voiceProfile.actionFrameLine}`);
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
    riskLine: null,
    nextActionLine: null,
    afterThisLine: null,
    moduleContextLine: null,
    voiceProfileId: "general_operational",
    voiceCadence: "steady_operational",
    voiceLeadLine: null,
    voiceActionFrameLine: null,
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
      reasonLine = buildServiceLoadReason(
        operationalSignals.serviceLoad,
        primaryArea,
      );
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

  const riskLine = buildRiskLine({
    focusKind,
    priorityLevel,
    operationalSignals,
    primaryArea,
    todayStatus,
  });

  const afterThisLine = buildAfterThisLine({
    focusKind,
    serviceLoad: operationalSignals.serviceLoad,
    primaryArea,
    uiContext,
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

  const groundingFacts = buildGroundingFacts({
    operationalSignals,
    primaryArea,
    todayStatus,
    uiContext,
    voiceProfile,
  });

  const groundedSummary = [
    priorityLabel,
    voiceProfile.leadLine,
    moduleContextLine,
    reasonLine,
    riskLine,
    nextActionLine,
  ]
    .filter(Boolean)
    .join(" ");

  const groundedAnswer = [
    voiceProfile.leadLine,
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
    voiceLeadLine: voiceProfile.leadLine,
    voiceActionFrameLine: voiceProfile.actionFrameLine,
    groundedSummary,
    groundedAnswer,
    groundingFacts,
    promptBlock,
  };
}