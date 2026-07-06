import type { ActiveFlow, AssistantAction } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import {
  classifyExplicitModuleCommand,
} from "./assistant_nora_explicit_module_commands";
import {
  type SetupIdentityDraft,
  didSetupIdentityDraftProgress,
  extractSetupIdentityDraft,
  hasAnySetupIdentityDraft,
  hasCompleteSetupIdentityDraft,
  isSetupIdentityCorrectionRequest,
  isSetupIdentityDraftingRequest,
  isSetupIdentityResetRequest,
  safeSetupIdentityDraft,
} from "./assistant_setup_identity";
import {
  type SetupAreasTablesDraft,
  type SetupBookingRulesDraft,
  type SetupTeamAccessDraft,
  didSetupAreasTablesDraftProgress,
  didSetupBookingRulesDraftProgress,
  didSetupTeamAccessDraftProgress,
  extractSetupAreasTablesDraft,
  extractSetupBookingRulesDraft,
  extractSetupTeamAccessDraft,
  hasAnySetupAreasTablesDraft,
  hasAnySetupBookingRulesDraft,
  hasAnySetupTeamAccessDraft,
  hasCompleteSetupAreasTablesDraft,
  hasCompleteSetupBookingRulesDraft,
  hasCompleteSetupTeamAccessDraft,
  isSetupShortAdvanceFollowUp,
  isSetupShortCorrectionFollowUp,
  safeSetupAreasTablesDraft,
  safeSetupBookingRulesDraft,
  safeSetupTeamAccessDraft,
} from "./assistant_setup_blocks";
import {
  buildTaskStateFlowData,
  buildTaskStateFromAgenda,
  inferAgendaFromTaskState,
  readTaskState,
} from "./assistant_task_state";
import {
  buildNoraStaffStrategyOpeningReply,
  detectNoraStaffStrategyIntent,
} from "./assistant_staff_strategy_router";

export type TaskAgendaKind =
  | "staff_add_member"
  | "staff_planning"
  | "restaurant_setup"
  | "reservation_management"
  | "table_management";

export type TaskAgendaStep =
  | "awaiting_open"
  | "awaiting_form_presence"
  | "awaiting_form_fill"
  | "awaiting_post_save_check"
  | "awaiting_visibility_resolution"
  | "awaiting_time_scope"
  | "awaiting_service_moment"
  | "awaiting_planning_basis"
  | "ready_to_prepare"
  | "awaiting_setup_scope"
  | "awaiting_setup_identity"
  | "awaiting_setup_areas_tables"
  | "awaiting_setup_booking_rules"
  | "awaiting_setup_team_access"
  | "ready_to_configure_setup";

export type TaskAgenda = {
  kind: TaskAgendaKind;
  step: TaskAgendaStep;
  topic: "staff" | "setup" | "reservations" | "operations";
  timeframe?: "today" | "tomorrow" | "week";
  reservationFocus?: "reservations" | "calendar" | "checkin" | "customers";
  planningBasis?: "booked" | "standard";
  serviceMoment?: "lunch" | "dinner" | "full_day";
  department?: "kitchen" | "dining_room" | "bar" | "hosting";
  timeRange?: string;
};

export type TaskAgendaDecision = {
  detected: boolean;
  agenda: TaskAgenda | null;
  answer: string | null;
  action?: AssistantAction;
  activeFlowType: string | null;
  reason: string;
};

type ClientRecentTurnAgendaSeed = {
  lastModuleKey?: string;
  lastPageKey?: string;
  currentIntent?: string;
  currentPriority?: string;
  lastMicroGoal?: string;
  lastRecommendedNextStep?: string;
} | null;

type ClientOperationalSnapshotAgendaSeed = {
  flowType?: string;
  agendaKind?: string;
  agendaTopic?: string;
  taskKind?: string;
  taskDomain?: string;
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

function normalizeAgendaText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeAgendaUi(value?: string | null) {
  return String(value || "").trim().toLowerCase();
}

function buildAgendaContinuityText(seed?: ClientRecentTurnAgendaSeed) {
  if (!seed) return "";

  return normalizeAgendaText(
    [
      seed.currentIntent,
      seed.currentPriority,
      seed.lastMicroGoal,
      seed.lastRecommendedNextStep,
      seed.lastPageKey,
      seed.lastModuleKey,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function hasAgendaSeedEnoughSignals(seed?: ClientRecentTurnAgendaSeed) {
  if (!seed) return false;

  const count = [
    seed.currentIntent,
    seed.currentPriority,
    seed.lastMicroGoal,
    seed.lastRecommendedNextStep,
  ]
    .map((item) => String(item || "").trim())
    .filter(Boolean).length;

  return count >= 2 || !!String(seed.currentPriority || "").trim();
}

function isAgendaSeedShortFollowUpMessage(text: string) {
  if (!text) return false;

  const tokens = text.split(" ").filter(Boolean);
  if (text.length <= 72 || tokens.length <= 11) return true;

  return (
    /\b(ok|okay|va bene|perfetto|si|sì|vai|procedi|continua|andiamo|fallo|fai tu|esatto|giusto|bene|ora|adesso)\b/.test(
      text,
    ) ||
    /\b(non|anzi|correggo|riparti|riprendiamo|da qui|come detto|quello di prima|quella di prima|restiamo li|restiamo qui)\b/.test(
      text,
    )
  );
}

function inferSetupStepFromSeed(seedText: string): TaskAgendaStep {
  const setupScope = readRestaurantSetupScope(seedText);
  if (setupScope === "identity") return "awaiting_setup_identity";
  if (setupScope === "areas_tables") return "awaiting_setup_areas_tables";
  if (setupScope === "booking_rules") return "awaiting_setup_booking_rules";
  if (setupScope === "team_access") return "awaiting_setup_team_access";
  return "awaiting_setup_scope";
}

function inferStaffPlanningAgendaFromSeed(seedText: string): TaskAgenda {
  const timeframe = readTimeframe(seedText);
  const planningBasis = hasPlanningBasisBooked(seedText)
    ? "booked"
    : hasPlanningBasisStandard(seedText)
      ? "standard"
      : undefined;
  const serviceMoment = readServiceMoment(seedText);
  const department = readStaffPlanningDepartment(seedText) || undefined;
  const timeRange = readStaffPlanningTimeRange(seedText) || undefined;

  const step: TaskAgendaStep =
    timeframe && planningBasis && serviceMoment
      ? "ready_to_prepare"
      : timeframe && planningBasis
        ? "awaiting_service_moment"
        : timeframe
          ? timeframe === "week"
            ? "awaiting_planning_basis"
            : "awaiting_service_moment"
          : "awaiting_time_scope";

  return {
    kind: "staff_planning",
    step,
    topic: "staff",
    timeframe: timeframe || undefined,
    planningBasis,
    serviceMoment: serviceMoment || undefined,
    department,
    timeRange,
  };
}

function inferReservationAgendaFromSeed(seedText: string): TaskAgenda {
  const timeframe = readTimeframe(seedText);
  const reservationFocus = readReservationManagementFocus(seedText) || undefined;
  const serviceMoment = readServiceMoment(seedText) || undefined;

  return {
    kind: "reservation_management",
    step:
      timeframe || reservationFocus === "checkin" || reservationFocus === "customers"
        ? "ready_to_prepare"
        : "awaiting_time_scope",
    topic: "reservations",
    timeframe: timeframe || undefined,
    reservationFocus,
    serviceMoment: serviceMoment || undefined,
  };
}

function inferAgendaFromClientRecentTurn(args: {
  clientRecentTurn?: ClientRecentTurnAgendaSeed;
  userText: string;
}): TaskAgenda | null {
  const seed = args.clientRecentTurn ?? null;
  const userText = normalizeAgendaText(args.userText);
  if (!seed || !userText) return null;
  if (!isAgendaSeedShortFollowUpMessage(userText)) return null;
  if (!hasAgendaSeedEnoughSignals(seed)) return null;

  const seedText = buildAgendaContinuityText(seed);
  const pageKey = normalizeAgendaUi(seed.lastPageKey || null);
  const moduleKey = normalizeAgendaUi(seed.lastModuleKey || null);
  const combined = [pageKey, moduleKey, seedText].filter(Boolean).join(" ");

  if (!combined) return null;

  const looksLikeSetup =
    pageKey === "setup" ||
    moduleKey === "setup" ||
    /(?:settings|config|anagrafica|sale|tavoli|orari e prenotazioni|team e accessi|impostazioni iniziali)/.test(
      combined,
    );
  if (looksLikeSetup) {
    return {
      kind: "restaurant_setup",
      step: inferSetupStepFromSeed(seedText),
      topic: "setup",
    };
  }

  const looksLikeStaff =
    pageKey === "admin__staff__schedule" ||
    moduleKey === "staff_schedule" ||
    /(?:turni|staff|squadra|copertura|reparto|cucina|sala|bar|accoglienza)/.test(
      combined,
    );
  if (looksLikeStaff) {
    return inferStaffPlanningAgendaFromSeed(seedText);
  }

  const looksLikeReservations =
    /(?:reservations|prenotazioni|reservation_form|calendar|calendario|checkin|customers|cliente|clienti|booking)/.test(
      combined,
    );
  if (looksLikeReservations) {
    return inferReservationAgendaFromSeed(seedText);
  }

  const looksLikeTables =
    /(?:tables|tavoli|floorplan|table_management|sala e tavoli|mappa tavoli)/.test(
      combined,
    );
  if (looksLikeTables) {
    return {
      kind: "table_management",
      step: "ready_to_prepare",
      topic: "operations",
    };
  }

  return null;
}

function inferAgendaFromClientOperationalSnapshot(
  seed?: ClientOperationalSnapshotAgendaSeed,
): TaskAgenda | null {
  if (!seed) return null;

  const agendaKind = String(seed.agendaKind || "").trim();
  const taskKind = String(seed.taskKind || "").trim();
  const currentStep = String(seed.currentStep || "").trim();

  if (!agendaKind && !taskKind && !String(seed.taskDomain || "").trim()) {
    return null;
  }

  if (agendaKind === "staff_planning" || taskKind === "staff_planning") {
    return {
      kind: "staff_planning",
      step: (currentStep as TaskAgendaStep) || "awaiting_time_scope",
      topic: "staff",
      timeframe:
        seed.timeframe === "today" ||
        seed.timeframe === "tomorrow" ||
        seed.timeframe === "week"
          ? seed.timeframe
          : undefined,
      planningBasis:
        String(seed.nextUsefulAction || "").toLowerCase().includes("prenotati")
          ? "booked"
          : String(seed.nextUsefulAction || "").toLowerCase().includes("standard")
            ? "standard"
            : undefined,
      serviceMoment:
        seed.serviceMoment === "lunch" ||
        seed.serviceMoment === "dinner" ||
        seed.serviceMoment === "full_day"
          ? seed.serviceMoment
          : undefined,
      department:
        seed.department === "kitchen" ||
        seed.department === "dining_room" ||
        seed.department === "bar" ||
        seed.department === "hosting"
          ? seed.department
          : undefined,
    };
  }

  if (agendaKind === "restaurant_setup" || taskKind === "restaurant_setup") {
    return {
      kind: "restaurant_setup",
      step: (currentStep as TaskAgendaStep) || "awaiting_setup_scope",
      topic: "setup",
    };
  }

  if (
    agendaKind === "reservation_management" ||
    taskKind === "reservation_management"
  ) {
    return {
      kind: "reservation_management",
      step: (currentStep as TaskAgendaStep) || "awaiting_time_scope",
      topic: "reservations",
      timeframe:
        seed.timeframe === "today" ||
        seed.timeframe === "tomorrow" ||
        seed.timeframe === "week"
          ? seed.timeframe
          : undefined,
      reservationFocus:
        seed.reservationFocus === "reservations" ||
        seed.reservationFocus === "calendar" ||
        seed.reservationFocus === "checkin" ||
        seed.reservationFocus === "customers"
          ? seed.reservationFocus
          : undefined,
      serviceMoment:
        seed.serviceMoment === "lunch" ||
        seed.serviceMoment === "dinner" ||
        seed.serviceMoment === "full_day"
          ? seed.serviceMoment
          : undefined,
    };
  }

  if (agendaKind === "table_management" || taskKind === "table_management") {
    return {
      kind: "table_management",
      step: (currentStep as TaskAgendaStep) || "ready_to_prepare",
      topic: "operations",
    };
  }

  return null;
}

function getTaskAgenda(activeFlow?: ActiveFlow | null): TaskAgenda | null {
  const raw = activeFlow?.data?.taskAgenda;
  if (!raw || typeof raw !== "object") return null;

  const kind = String((raw as any).kind || "").trim();
  const step = String((raw as any).step || "").trim();
  const topic = String((raw as any).topic || "").trim();
  const timeframe = String((raw as any).timeframe || "").trim();
  const reservationFocus = String((raw as any).reservationFocus || "").trim();
  const planningBasis = String((raw as any).planningBasis || "").trim();
  const serviceMoment = String((raw as any).serviceMoment || "").trim();
  const department = String((raw as any).department || "").trim();
  const timeRange = String((raw as any).timeRange || "").trim();

  if (
    ![
      "staff_add_member",
      "staff_planning",
      "restaurant_setup",
      "reservation_management",
      "table_management",
    ].includes(kind) ||
    ![
      "awaiting_open",
      "awaiting_form_presence",
      "awaiting_form_fill",
      "awaiting_post_save_check",
      "awaiting_visibility_resolution",
      "awaiting_time_scope",
      "awaiting_service_moment",
      "awaiting_planning_basis",
      "ready_to_prepare",
      "awaiting_setup_scope",
      "awaiting_setup_identity",
      "awaiting_setup_areas_tables",
      "awaiting_setup_booking_rules",
      "awaiting_setup_team_access",
      "ready_to_configure_setup",
    ].includes(step) ||
    !["staff", "setup", "reservations", "operations"].includes(topic)
  ) {
    return null;
  }

  return {
    kind: kind as TaskAgendaKind,
    step: step as TaskAgendaStep,
    topic: topic as TaskAgenda["topic"],
    timeframe:
      timeframe === "today" || timeframe === "tomorrow" || timeframe === "week"
        ? timeframe
        : undefined,
    reservationFocus:
      reservationFocus === "reservations" ||
      reservationFocus === "calendar" ||
      reservationFocus === "checkin" ||
      reservationFocus === "customers"
        ? reservationFocus
        : undefined,
    planningBasis:
      planningBasis === "booked" || planningBasis === "standard"
        ? planningBasis
        : undefined,
    serviceMoment:
      serviceMoment === "lunch" ||
      serviceMoment === "dinner" ||
      serviceMoment === "full_day"
        ? serviceMoment
        : undefined,
    department:
      department === "kitchen" ||
      department === "dining_room" ||
      department === "bar" ||
      department === "hosting"
        ? department
        : undefined,
    timeRange: timeRange || undefined,
  };
}

function inferAgendaFromPendingContract(activeFlow?: ActiveFlow | null): TaskAgenda | null {
  const raw = activeFlow?.data?.pendingFollowUpContract;
  if (!raw || typeof raw !== "object") return null;

  if (String((raw as any).kind || "").trim() !== "staff_add_from_first_click") {
    return null;
  }

  const stage = String((raw as any).stage || "").trim();
  const mappedStep: TaskAgendaStep =
    stage === "inside_form"
      ? "awaiting_form_fill"
      : stage === "after_save"
        ? "awaiting_post_save_check"
        : "awaiting_open";

  return {
    kind: "staff_add_member",
    step: mappedStep,
    topic: "staff",
  };
}

function inferAgendaFromActiveFlow(activeFlow?: ActiveFlow | null): TaskAgenda | null {
  if (!activeFlow?.type) return null;

  if (String(activeFlow.type) === "staff_planning") {
    return {
      kind: "staff_planning",
      step: "awaiting_time_scope",
      topic: "staff",
    };
  }

  return null;
}

function inferAgendaFromUiContext(uiContext?: AssistantUiContext | null): TaskAgenda | null {
  if (!isOnStaffSchedule(uiContext)) return null;

  return {
    kind: "staff_planning",
    step: "awaiting_time_scope",
    topic: "staff",
  };
}

function isStaffAddInitial(text: string) {
  return (
    (/\b(aggiunger|aggiungere|inserire|caricare|creare)\b/.test(text) &&
      /\b(staff|dipendent|camerier|membro)\b/.test(text)) ||
    /\bnuovo dipendente\b/.test(text) ||
    /\bmembro nello staff\b/.test(text)
  );
}

function isStaffFirstClickFollowUp(text: string) {
  return [
    /^\bguidami tu\b$/,
    /^\bguidami dal primo click\b$/,
    /^\baiutami tu\b$/,
    /^\baiutami\b$/,
    /^\bguidami\b$/,
    /^\bda li\b$/,
    /^\bvai avanti\b$/,
  ].some((pattern) => pattern.test(text));
}

function isStaffPresenceFollowUp(text: string) {
  return [
    /^\bci sono\b$/,
    /^\beccomi\b$/,
    /^\bsono dentro\b$/,
    /^\bsono qui\b$/,
    /^ok$/i,
    /^okay$/i,
  ].some((pattern) => pattern.test(text));
}

function isStaffSaveFollowUp(text: string) {
  return [
    /^\bho salvato\b/,
    /^\bsalvato\b$/,
    /^\bho fatto\b$/,
    /^\bfatto\b$/,
    /^\bok salvato\b$/,
    /^\be adesso\b$/,
    /^\bora\b$/,
  ].some((pattern) => pattern.test(text));
}

function isStaffVisibilityBlocker(text: string) {
  return [
    /\bnon compare\b/,
    /\bnon si vede\b/,
    /\bnon lo vedo\b/,
    /\bnon la vedo\b/,
    /\bnon me lo trova\b/,
  ].some((pattern) => pattern.test(text));
}

function isStaffPlanningInitial(text: string) {
  if (detectNoraStaffStrategyIntent(text).detected) return true;

  return (
    ((/\b(turni|fare i turni|preparare i turni|creare i turni)\b/.test(text) &&
      /\b(staff|squadra|copertura|prenotat|settimana|domani|oggi|tutti)\b/.test(
        text,
      )) ||
      (/\bturni\b/.test(text) &&
        /\b(per tutti|prenotat|coperti|settimana|domani|oggi)\b/.test(text)) ||
      (/\bprenotat/i.test(text) && /\b(preparami|costruisci|crea|organizza)\b/.test(text)))
  );
}

function isRestaurantSetupInitial(text: string) {
  return (
    /\bimpostazioni iniziali\b/.test(text) ||
    (/\bconfigur/i.test(text) && /\bristorant/i.test(text))
  );
}

function isOnReservationsModule(uiContext?: AssistantUiContext | null) {
  const pageKey = normalizeAgendaUi(uiContext?.pageKey);
  const moduleKey = normalizeAgendaUi(uiContext?.moduleKey);
  const pathname = normalizeAgendaUi(uiContext?.pathname);

  return (
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "reservation_form" ||
    pageKey === "calendar" ||
    pageKey === "calendario" ||
    pageKey === "checkin" ||
    pageKey === "customers" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "reservation_form" ||
    moduleKey === "checkin" ||
    moduleKey === "customers" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/checkin") ||
    pathname.includes("/admin/customers")
  );
}

function isOnTablesModule(uiContext?: AssistantUiContext | null) {
  const pageKey = normalizeAgendaUi(uiContext?.pageKey);
  const moduleKey = normalizeAgendaUi(uiContext?.moduleKey);
  const pathname = normalizeAgendaUi(uiContext?.pathname);

  return (
    pageKey === "tables" ||
    pageKey === "tavoli" ||
    pageKey === "floorplan" ||
    pageKey === "table_management" ||
    moduleKey === "tables" ||
    moduleKey === "tavoli" ||
    moduleKey === "floorplan" ||
    moduleKey === "table_management" ||
    pathname.includes("/admin/tables") ||
    pathname.includes("/admin/piantina_tavoli") ||
    pathname.includes("/admin/floor")
  );
}

function isReservationCrudRequest(text: string) {
  return (
    /\b(prenotazione|prenotazioni|booking)\b/.test(text) &&
    /\b(modifica|modificare|sposta|spostare|annulla|annullare|cancella|cancellare|aggiorna|aggiornare|crea|creare|aggiungi|inserisci|prenota)\b/.test(
      text,
    )
  );
}

function isStrongOperationalDomainOverride(text: string) {
  if (!text) return false;

  if (isReservationCrudRequest(text)) {
    return false;
  }

  const birthdayOrEvent =
    /\b(festa|compleanno|evento|eventi|preventivo|preventivi|banqueting)\b/.test(
      text,
    ) &&
    /\b(persone|pax|cliente|clienti|sala|cucina|scheda|operativa|consigli|consiglio|preparare|preparami|devo|menu)\b/.test(
      text,
    );

  const eventFollowUp =
    /\b(scheda operativa|foglio operativo|sala e cucina|sala cucina|mandamela in whatsapp al cliente|mandamelo in whatsapp al cliente|piu semplice per lo staff|piu semplice per i ragazzi|piu corta|piu elegante)\b/.test(
      text,
    );

  const reorder =
    /\b(riordino|riordina|ordine|scorte|mancanze|sotto scorta)\b/.test(text) &&
    /\b(bar|banco|cucina|sala|weekend|fine settimana|sabato|domenica)\b/.test(
      text,
    );

  const reorderFollowUp =
    /\b(fammelo per i ragazzi|fammi una checklist stampabile|checklist stampabile|dividilo per urgente|da controllare|urgente e da controllare)\b/.test(
      text,
    );

  const staffShortage =
    /\b(sala piena|sala carica|locale pieno|tutto pieno)\b/.test(text) &&
    /\b(manca una persona|mi manca una persona|manca personale|siamo corti|sono corto|scoperto|copertura|come mi muovo)\b/.test(
      text,
    );

  const staffShortageFollowUp =
    /\b(spiegalo al responsabile di sala|responsabile di sala|piu corto|da leggere prima del servizio|mandamelo in whatsapp ai ragazzi)\b/.test(
      text,
    );

  const haccp =
    /\b(frigo|frigorifero|abbattitore|cella|haccp)\b/.test(text) &&
    /\b(fuori temperatura|temperatura|fuori range|anomalia|cosa faccio|come mi muovo)\b/.test(
      text,
    );

  const briefing =
    /\b(briefing|pre servizio|pre-servizio|prima del servizio)\b/.test(text);

  const director =
    /\b(cosa faccio adesso nel locale|cosa faccio adesso|da dove parto|controllo rapido|checklist di controllo rapido)\b/.test(
      text,
    );

  const customerCommunication =
    /\b(preparami un messaggio|messaggio per confermare|confermare una prenotazione|messaggio cliente|whatsapp cliente)\b/.test(
      text,
    );

  return (
    birthdayOrEvent ||
    eventFollowUp ||
    reorder ||
    reorderFollowUp ||
    staffShortage ||
    staffShortageFollowUp ||
    haccp ||
    briefing ||
    director ||
    customerCommunication
  );
}

function isReservationManagementInitial(text: string) {
  const hasReservationSurface =
    /\b(prenotazioni|prenotazione|booking|calendario|agenda|check-?in|clienti|cliente|rubrica clienti)\b/.test(
      text,
    );
  const hasOperationalVerb =
    /\b(controlla|controlliamo|vedi|vediamo|guarda|guardiamo|apri|apriamo|passiamo|torniamo|restiamo|organizza|gestisci|sistemiamo|lavoriamo)\b/.test(
      text,
    );
  const hasCrudVerb =
    /\b(crea|aggiungi|inserisci|prenota|modifica|sposta|annulla|cancella|aggiorna)\b/.test(
      text,
    );

  return hasReservationSurface && hasOperationalVerb && !hasCrudVerb;
}

function readReservationManagementFocus(
  text: string,
): TaskAgenda["reservationFocus"] | undefined {
  if (/\b(check-?in|arrivi|arrivo cliente|ingressi)\b/.test(text)) {
    return "checkin";
  }

  if (/\b(clienti|cliente|rubrica clienti|anagrafica clienti)\b/.test(text)) {
    return "customers";
  }

  if (/\b(calendario|agenda)\b/.test(text)) {
    return "calendar";
  }

  if (/\b(prenotazioni|prenotazione|booking)\b/.test(text)) {
    return "reservations";
  }

  return undefined;
}

function isTableManagementInitial(text: string) {
  const hasTableSurface =
    /\b(tavoli|tavolo|piantina|floorplan|mappa tavoli|disposizione tavoli)\b/.test(
      text,
    );
  const hasOperationalVerb =
    /\b(controlla|controlliamo|vedi|vediamo|guarda|guardiamo|apri|apriamo|passiamo|torniamo|restiamo|sistemiamo|organizziamo|lavoriamo)\b/.test(
      text,
    );
  const hasSetupVerb =
    /\b(configura|configuriamo|imposta|impostiamo|setup|numerazione)\b/.test(text);

  return hasTableSurface && hasOperationalVerb && !hasSetupVerb;
}

function isReservationExecuteFollowUp(text: string) {
  return (
    isSetupShortAdvanceFollowUp(text) ||
    /\b(apri|portami|portaci|andiamo|entra|entriamo|vai|vacci|passiamo|continua|segna|registra|restiamo)\b/.test(
      text,
    )
  );
}

function isTableExecuteFollowUp(text: string) {
  return (
    isSetupShortAdvanceFollowUp(text) ||
    /\b(apri|portami|portaci|andiamo|entra|entriamo|vai|vacci|passiamo|continua)\b/.test(text)
  );
}

function isReservationPageArrivalFollowUp(text: string) {
  return (
    /^\b(eccomi|ci sono|sono dentro|sono qui|ok|perfetto)\b$/.test(text) ||
    /\b(sono nelle prenotazioni|sono nel calendario|sono nella pagina prenotazioni|sono nel check-?in|sono negli arrivi|sono nei clienti|sono nella scheda clienti)\b/.test(
      text,
    )
  );
}

function isTablePageArrivalFollowUp(text: string) {
  return (
    /^\b(eccomi|ci sono|sono dentro|sono qui|ok|perfetto)\b$/.test(text) ||
    /\b(sono nei tavoli|sono nella mappa tavoli|sono nella piantina)\b/.test(text)
  );
}

function buildReservationManagementInitialReply() {
  return "Va bene. Restiamo sul fronte clienti e prenotazioni. Dimmi solo se guardiamo prenotazioni, calendario, check-in o clienti. Se vuoi, stringiamo subito anche su oggi, domani o settimana.";
}

function buildReservationManagementTimeframeReply(args: {
  timeframe?: TaskAgenda["timeframe"];
  serviceMoment?: TaskAgenda["serviceMoment"];
  reservationFocus?: TaskAgenda["reservationFocus"];
}) {
  const focusLabel =
    args.reservationFocus === "calendar"
      ? "calendario"
      : args.reservationFocus === "checkin"
        ? "check-in"
        : args.reservationFocus === "customers"
          ? "clienti"
          : "prenotazioni";
  const timeframeLabel =
    args.timeframe === "today"
      ? "oggi"
      : args.timeframe === "tomorrow"
        ? "domani"
        : args.timeframe === "week"
          ? "la settimana"
          : "il periodo giusto";
  const serviceLabel =
    args.serviceMoment === "lunch"
      ? " a pranzo"
      : args.serviceMoment === "dinner"
        ? " a cena"
        : args.serviceMoment === "full_day"
          ? " sull'intera giornata"
          : "";

  return `Perfetto. Restiamo su ${focusLabel} di ${timeframeLabel}${serviceLabel}. Se per te va bene, ti porto direttamente nel punto giusto e guardiamo quel blocco.`;
}

function buildReservationManagementStateReply(args: {
  timeframe?: TaskAgenda["timeframe"];
  serviceMoment?: TaskAgenda["serviceMoment"];
  reservationFocus?: TaskAgenda["reservationFocus"];
  corrected?: boolean;
}) {
  const focusLabel =
    args.reservationFocus === "calendar"
      ? "calendario"
      : args.reservationFocus === "checkin"
        ? "check-in"
        : args.reservationFocus === "customers"
          ? "clienti"
          : "prenotazioni";
  const timeframeLabel =
    args.timeframe === "today"
      ? "oggi"
      : args.timeframe === "tomorrow"
        ? "domani"
        : args.timeframe === "week"
          ? "settimana"
          : "il periodo giusto";
  const serviceLabel =
    args.serviceMoment === "lunch"
      ? "solo pranzo"
      : args.serviceMoment === "dinner"
        ? "solo cena"
        : args.serviceMoment === "full_day"
          ? "giornata intera"
          : "senza stringere ancora sul servizio";

  return args.corrected
    ? `Va bene, correggo così: ${focusLabel} su ${timeframeLabel}, ${serviceLabel}.`
    : `Perfetto. ${focusLabel} su ${timeframeLabel}, ${serviceLabel}.`;
}

function buildReservationManagementOnModuleReply(args: {
  timeframe?: TaskAgenda["timeframe"];
  serviceMoment?: TaskAgenda["serviceMoment"];
  reservationFocus?: TaskAgenda["reservationFocus"];
}) {
  const focusLabel =
    args.reservationFocus === "calendar"
      ? "calendario"
      : args.reservationFocus === "checkin"
        ? "check-in"
        : args.reservationFocus === "customers"
          ? "clienti"
          : "prenotazioni";
  const timeframeLabel =
    args.timeframe === "today"
      ? "oggi"
      : args.timeframe === "tomorrow"
        ? "domani"
        : args.timeframe === "week"
          ? "questa settimana"
          : "il periodo giusto";
  const serviceLabel =
    args.serviceMoment === "lunch"
      ? " a pranzo"
      : args.serviceMoment === "dinner"
        ? " a cena"
        : "";

  if (args.reservationFocus === "checkin") {
    return `Perfetto. Siamo gia sul check-in: guardiamo ${timeframeLabel}${serviceLabel} e teniamo il focus sugli arrivi da gestire.`;
  }

  if (args.reservationFocus === "customers") {
    return `Perfetto. Siamo gia sui clienti: guardiamo ${timeframeLabel}${serviceLabel} e teniamo il focus sulla scheda giusta.`;
  }

  return `Perfetto. Siamo gia su ${focusLabel}: guardiamo ${timeframeLabel}${serviceLabel} e teniamo il focus su quel blocco.`;
}

function buildTableManagementInitialReply() {
  return "Va bene. Restiamo su sala e tavoli. Se per te va bene ti porto direttamente nella mappa tavoli e lavoriamo da li, senza allargarci.";
}

function buildTableManagementExecutionReply() {
  return "Perfetto. Restiamo su sala e tavoli. Ti porto nella mappa tavoli e guardiamo il blocco giusto.";
}

function buildTableManagementOnModuleReply() {
  return "Perfetto. Siamo gia nella mappa tavoli: restiamo qui e lavoriamo sulla sala senza cambiare fronte.";
}

function readRestaurantSetupScope(
  text: string,
): "identity" | "areas_tables" | "booking_rules" | "team_access" | "staff" | null {
  if (
    /\b(anagrafica|locale|ristorante|dati del locale|dati locale|informazioni del locale)\b/.test(
      text,
    )
  ) {
    return "identity";
  }

  if (
    /\b(sale e tavoli|sala e tavoli|sale|tavoli|mappa tavoli|pianta tavoli|disposizione tavoli|numerazione tavoli|numeri tavoli|aree|zone)\b/.test(
      text,
    )
  ) {
    return "areas_tables";
  }

  if (
    /\b(orari e prenotazioni|orari|slot|fasce orarie|regole prenotazioni|prenotazioni|calendario prenotazioni|giorni di chiusura|chiusure|durata tavolo|durata media|turni pranzo|turni cena)\b/.test(
      text,
    )
  ) {
    return "booking_rules";
  }

  if (
    /\b(team|accessi|ruoli|permessi|inviti|invitati|chi puo usare|chi puo' usare|chi usa il sistema|utenti|account)\b/.test(
      text,
    )
  ) {
    return "team_access";
  }

  if (/\bstaff\b/.test(text)) {
    return "staff";
  }

  return null;
}

function buildRestaurantSetupScopeReply(
  scope: "identity" | "areas_tables" | "booking_rules" | "team_access" | "staff",
) {
  switch (scope) {
    case "identity":
      return 'Perfetto. Partiamo dall\'anagrafica del locale. Mi servono solo nome visibile del ristorante, contatti operativi e indirizzo completo da esporre. Per esempio: "Trattoria al Porto, 081..., info@..., via Roma 12".';
    case "areas_tables":
      return 'Perfetto. Partiamo da sale e tavoli. Chiudiamo prima la struttura base che ti serve per lavorare: quante aree vuoi tenere separate, come le chiami e se dentro ogni area la numerazione tavoli esiste gia oppure la impostiamo da zero. Per esempio: "sala interna, veranda e dehors; tavoli numerati da zero".';
    case "booking_rules":
      return 'Perfetto. Partiamo da orari e prenotazioni. Chiudiamo prima la base che ti rende operativo: orari reali, slot prenotabili e regole semplici su durata tavolo, capienza o blocchi. Per esempio: "pranzo 12:30-14:30 ogni 15 minuti, cena 19:30-22:30 ogni 30 minuti, durata standard 2 ore".';
    case "team_access":
      return 'Perfetto. Partiamo da team e accessi. Qui non parliamo dello staff di sala o cucina, ma di chi puo usare WePAX: chi inviti, con quale ruolo e quali contatti usi per farlo entrare. Per esempio: "titolare, manager di sala e amministrazione; inviti via mail".';
    case "staff":
      return "Va bene. Se vuoi lavorare sul setup staff ti porto sui turni e sull'organizzazione squadra, non sulle impostazioni iniziali del locale. Dimmi se vuoi aprire quel ramo.";
    default:
      return "Va bene. Scegliamo un solo blocco di setup da chiudere per primo.";
  }
}

function buildRestaurantSetupIdentityReply() {
  return "Perfetto. Restiamo sull'anagrafica del locale. Se nome, contatti e indirizzo sono chiari, il passo dopo sono sale e tavoli.";
}

function buildSetupIdentityMissingLine(draft: SetupIdentityDraft) {
  const missingName = !String(draft.displayName || "").trim();
  const missingContact =
    !String(draft.phone || "").trim() && !String(draft.email || "").trim();
  const missingAddress = !String(draft.address || "").trim();

  if (missingName && missingContact && missingAddress) {
    return "Mi servono nome visibile del locale, almeno un contatto operativo e indirizzo completo.";
  }

  if (!missingName && !missingContact && missingAddress) {
    return "Mi manca solo l'indirizzo completo e chiudiamo l'anagrafica.";
  }

  if (!missingName && missingContact && !missingAddress) {
    return "Mi manca solo almeno un contatto operativo tra telefono ed email.";
  }

  if (missingName && !missingContact && !missingAddress) {
    return "Mi manca solo il nome visibile del locale.";
  }

  if (!missingName && missingContact && missingAddress) {
    return "Mi manca almeno un contatto operativo e l'indirizzo completo.";
  }

  if (missingName && !missingContact && missingAddress) {
    return "Mi mancano il nome visibile del locale e l'indirizzo completo.";
  }

  if (missingName && missingContact && !missingAddress) {
    return "Mi mancano il nome visibile del locale e almeno un contatto operativo.";
  }

  return "Così la base anagrafica è chiara. Il passo dopo sono sale e tavoli oppure orari e prenotazioni.";
}

function buildSetupIdentityHelpHint(draft: SetupIdentityDraft) {
  const missingName = !String(draft.displayName || "").trim();
  const missingContact =
    !String(draft.phone || "").trim() && !String(draft.email || "").trim();
  const missingAddress = !String(draft.address || "").trim();

  if (missingName && missingContact && missingAddress) {
    return 'Se vuoi, scrivimela anche in una riga sola: "Solstitium, 339..., direzione@..., via Roma 12".';
  }

  if (!missingName && !missingContact && missingAddress) {
    return 'Se vuoi, basta anche solo l\'indirizzo in una riga: "via Roma 12, Napoli".';
  }

  if (!missingName && missingContact && !missingAddress) {
    return "Se vuoi, basta anche solo un telefono oppure una mail.";
  }

  if (missingName && !missingContact && !missingAddress) {
    return "Se vuoi, basta anche solo il nome visibile che vuoi far trovare ai clienti.";
  }

  if (!missingName && missingContact && missingAddress) {
    return 'Se vuoi, puoi mandarmi contatto e indirizzo in una riga sola: "339..., via Roma 12".';
  }

  if (missingName && !missingContact && missingAddress) {
    return 'Se vuoi, puoi mandarmi nome e indirizzo in una riga sola: "Solstitium, via Roma 12".';
  }

  if (missingName && missingContact && !missingAddress) {
    return 'Se vuoi, puoi mandarmi nome e contatto in una riga sola: "Solstitium, 339...".';
  }

  return "";
}

function buildRestaurantSetupIdentityDraftReply(args: {
  text?: string | null;
  draft: SetupIdentityDraft;
}) {
  const draft = args.draft;
  const filledCount = [draft.displayName, draft.phone || draft.email, draft.address].filter(Boolean)
    .length;
  const sourceText = String(args.text || "").trim();
  const lines = [
    isSetupIdentityResetRequest(sourceText)
      ? "Va bene, ripartiamo puliti sull'anagrafica:"
      : isSetupIdentityCorrectionRequest(sourceText)
        ? "Va bene, aggiorno l'anagrafica cosi:"
        : isSetupIdentityDraftingRequest(sourceText)
          ? "Certo, te la metto giu cosi:"
          : filledCount <= 1
            ? "Va bene, mi segno questo:"
            : "Va bene, la base anagrafica per ora e questa:",
  ];

  if (draft.displayName) {
    lines.push(`- Nome locale: ${draft.displayName}`);
  }

  const contactParts = [draft.phone, draft.email].filter(Boolean);
  if (contactParts.length) {
    lines.push(`- Contatti operativi: ${contactParts.join(" - ")}`);
  }

  if (draft.address) {
    lines.push(`- Indirizzo: ${draft.address}`);
  }

  lines.push(buildSetupIdentityMissingLine(draft));
  const helpHint = buildSetupIdentityHelpHint(draft);
  if (helpHint) lines.push(helpHint);

  return lines.join("\n");
}

function buildRestaurantSetupIdentityResetReply() {
  return "Va bene, azzero quello che avevo capito sull'anagrafica. Ripartiamo puliti: mi servono nome visibile del locale, almeno un contatto operativo e indirizzo completo.";
}

function buildRestaurantSetupAreasTablesReply(draft?: SetupAreasTablesDraft | null) {
  if (!draft) {
    return 'Perfetto. Restiamo su sale e tavoli. Mi serve solo la struttura minima per aprire bene il servizio: quante aree tieni distinte, come le chiami e se la numerazione tavoli esiste gia oppure la impostiamo da zero. Se vuoi puoi scrivermela cosi: "sala principale, veranda, dehors; tavoli numerati".';
  }

  const lines = ["Perfetto. Per ora su sale e tavoli mi segno questo:"];
  if ((draft.areaNames || []).length) lines.push(`- Aree: ${(draft.areaNames || []).join(", ")}`);
  if (draft.numberingMode === "existing") lines.push("- Tavoli: numerazione gia esistente");
  if (draft.numberingMode === "from_scratch") lines.push("- Tavoli: numerazione da impostare da zero");

  if (!(draft.areaNames || []).length && !draft.numberingMode) {
    lines.push("Mi servono almeno i nomi delle aree e se la numerazione tavoli esiste gia oppure la impostiamo da zero.");
  } else if (!(draft.areaNames || []).length) {
    lines.push("Mi mancano solo i nomi delle aree da tenere separate.");
  } else if (!draft.numberingMode) {
    lines.push("Mi manca solo capire se la numerazione tavoli esiste gia oppure la impostiamo da zero.");
  } else {
    lines.push("Così la base di sale e tavoli è chiara. Il passo dopo naturale sono orari e prenotazioni oppure team e accessi.");
  }

  return lines.join("\n");
}

function buildRestaurantSetupBookingRulesReply(draft?: SetupBookingRulesDraft | null) {
  if (!draft) {
    return 'Perfetto. Restiamo su orari e prenotazioni. Mi dici solo la base che ti serve per aprire bene: orari veri, slot prenotabili e se vuoi regole standard o piu rigide su durata, capienza o blocchi. Se vuoi puoi scrivermela cosi: "pranzo 12-15 ogni 15 minuti, cena 19-23 ogni 30 minuti, durata 2 ore, max 6 per tavolo".';
  }

  const lines = ["Perfetto. Per ora su orari e prenotazioni mi segno questo:"];
  if (draft.lunchHours) lines.push(`- Pranzo: ${draft.lunchHours}`);
  if (draft.dinnerHours) lines.push(`- Cena: ${draft.dinnerHours}`);
  if (draft.slotMinutes) lines.push(`- Slot prenotabili: ogni ${draft.slotMinutes} minuti`);
  if (draft.durationMinutes) lines.push(`- Durata tavolo: ${draft.durationMinutes} minuti`);
  if (draft.maxPartySize) lines.push(`- Max per tavolo: ${draft.maxPartySize}`);
  if (draft.closureNotes) lines.push(`- Chiusure o blocchi: ${draft.closureNotes}`);

  if (!(draft.lunchHours || draft.dinnerHours) && !draft.slotMinutes) {
    lines.push("Mi servono almeno gli orari veri di prenotazione e ogni quanto vuoi aprire gli slot.");
  } else if (!(draft.lunchHours || draft.dinnerHours)) {
    lines.push("Mi mancano solo gli orari veri di pranzo, cena o entrambi.");
  } else if (!draft.slotMinutes) {
    lines.push("Mi manca solo ogni quanto vuoi aprire gli slot prenotabili.");
  } else {
    lines.push("Così la base di orari e slot è già chiara. Il passo dopo naturale sono team e accessi oppure sale e tavoli.");
  }

  return lines.join("\n");
}

function buildRestaurantSetupTeamAccessReply(draft?: SetupTeamAccessDraft | null) {
  if (!draft) {
    return 'Perfetto. Restiamo su team e accessi. Qui chiudiamo chi puo usare WePAX, non lo staff operativo del turno. Mi servono i ruoli da invitare, i contatti da usare per l\'invito e se qualcuno deve vedere tutto oppure solo il suo pezzo. Se vuoi puoi scrivermelo cosi: "titolare e manager tutto; sala solo prenotazioni; amministrazione solo anagrafica e report".';
  }

  const lines = ["Perfetto. Per ora su team e accessi mi segno questo:"];
  if ((draft.roles || []).length) lines.push(`- Ruoli da invitare: ${(draft.roles || []).join(", ")}`);
  if ((draft.inviteChannels || []).length) lines.push(`- Inviti: ${(draft.inviteChannels || []).join(", ")}`);
  if (draft.scopeNotes) lines.push(`- Permessi o visibilità: ${draft.scopeNotes}`);

  if (!(draft.roles || []).length && !(draft.inviteChannels || []).length) {
    lines.push("Mi servono almeno i ruoli che devono entrare in WePAX e come li vuoi invitare.");
  } else if (!(draft.roles || []).length) {
    lines.push("Mi mancano solo i ruoli che devono entrare in WePAX.");
  } else if (!(draft.inviteChannels || []).length) {
    lines.push("Mi manca solo come vuoi invitarli: mail, telefono o WhatsApp.");
  } else {
    lines.push("Così la base di team e accessi è chiara. Il passo dopo naturale sono orari e slot oppure sale e tavoli.");
  }

  return lines.join("\n");
}

function buildRestaurantSetupReadyReply(
  scope?: string | null,
  lastClosedScope?: string | null,
) {
  const effectiveScope = scope || lastClosedScope || null;

  if (effectiveScope === "identity") {
    return "Perfetto. La base anagrafica e chiara. Adesso il passo piu naturale e chiudere sale e tavoli, cosi la sala ha una struttura pronta da usare. Se preferisci, passiamo subito agli orari prenotabili.";
  }

  if (effectiveScope === "areas_tables") {
    return "Perfetto. La struttura di sale e tavoli e abbastanza chiara. Adesso il passo piu naturale e definire orari e regole prenotazioni, cosi puoi aprire il calendario con una base pulita. Se serve, possiamo anche rifinire prima l'anagrafica.";
  }

  if (effectiveScope === "booking_rules") {
    return "Perfetto. Le regole base di orari e prenotazioni sono impostate. Adesso il passo piu naturale e chiudere sale e tavoli, cosi la prenotazione si appoggia a una sala gia leggibile. Se serve, rifiniamo prima l'anagrafica.";
  }

  if (effectiveScope === "team_access") {
    return "Perfetto. Team e accessi sono piu chiari. Adesso il passo piu naturale e chiudere orari e prenotazioni oppure sale e tavoli, cosi il locale diventa davvero operativo. Se serve, rifiniamo prima l'anagrafica.";
  }

  return "Perfetto. Questa base iniziale e chiara. Dimmi quale pezzo vuoi chiudere subito dopo.";
}

function shouldConsumeSetupAreasTablesFollowUp(args: {
  text: string;
  previous: SetupAreasTablesDraft;
  current: SetupAreasTablesDraft;
}) {
  return (
    /\b(area|aree|sala|sale|tavoli|numerazione|mappa)\b/i.test(args.text) ||
    didSetupAreasTablesDraftProgress({
      previous: args.previous,
      current: args.current,
    }) ||
    (hasAnySetupAreasTablesDraft(args.previous) &&
      (isSetupShortAdvanceFollowUp(args.text) || isSetupShortCorrectionFollowUp(args.text)))
  );
}

function shouldConsumeSetupBookingRulesFollowUp(args: {
  text: string;
  previous: SetupBookingRulesDraft;
  current: SetupBookingRulesDraft;
}) {
  return (
    /\b(orari|slot|prenotazioni|durata|capienza|max|chiusura|chiusure|blocchi|regole|pranzo|cena)\b/i.test(
      args.text,
    ) ||
    didSetupBookingRulesDraftProgress({
      previous: args.previous,
      current: args.current,
    }) ||
    (hasAnySetupBookingRulesDraft(args.previous) &&
      (isSetupShortAdvanceFollowUp(args.text) || isSetupShortCorrectionFollowUp(args.text)))
  );
}

function shouldConsumeSetupTeamAccessFollowUp(args: {
  text: string;
  previous: SetupTeamAccessDraft;
  current: SetupTeamAccessDraft;
}) {
  return (
    /\b(team|accessi|ruoli|permessi|inviti|invitati|utenti|account|mail|email|telefono|whatsapp)\b/i.test(
      args.text,
    ) ||
    didSetupTeamAccessDraftProgress({
      previous: args.previous,
      current: args.current,
    }) ||
    (hasAnySetupTeamAccessDraft(args.previous) &&
      (isSetupShortAdvanceFollowUp(args.text) || isSetupShortCorrectionFollowUp(args.text)))
  );
}

function readTimeframe(text: string): TaskAgenda["timeframe"] | null {
  if (/\btutta la settimana\b|\bprossima settimana\b|\bdella settimana\b|\bsettimana\b/.test(text)) return "week";
  if (/\bdomani\b/.test(text)) return "tomorrow";
  if (/\boggi\b/.test(text)) return "today";
  return null;
}

function hasPlanningBasisBooked(text: string) {
  return /\bprenotat/i.test(text) || /\bcoperti\b/.test(text);
}

function hasPlanningBasisStandard(text: string) {
  return /\bcopertura standard\b/.test(text) || /\bstandard\b/.test(text);
}

function hasPlanningScopeAll(text: string) {
  return (
    /\bper tutti\b/.test(text) ||
    /\btutta la squadra\b/.test(text) ||
    /\btutto lo staff\b/.test(text)
  );
}

function readServiceMoment(text: string): TaskAgenda["serviceMoment"] | null {
  if (/\btutta la giornata\b|\bgiornata intera\b/.test(text)) return "full_day";
  if (/\bpranzo\b/.test(text)) return "lunch";
  if (/\bsera\b/.test(text) || /\bcena\b/.test(text) || /\bserale\b/.test(text)) return "dinner";
  return null;
}

function readStaffPlanningDepartment(text: string): "kitchen" | "dining_room" | "bar" | "hosting" | null {
  if (/\bcucina\b/.test(text)) return "kitchen";
  if (/\bsala\b/.test(text)) return "dining_room";
  if (/\bbar\b/.test(text)) return "bar";
  if (/\baccoglienza\b/.test(text) || /\breception\b/.test(text)) return "hosting";
  return null;
}

function readStaffPlanningTimeRange(text: string): string | null {
  const compactMatch = text.match(/\b(\d{1,2})\s*-\s*(\d{1,2})\b/);
  if (compactMatch?.[1] && compactMatch?.[2]) {
    return `${compactMatch[1].padStart(2, "0")}:00 - ${compactMatch[2].padStart(2, "0")}:00`;
  }

  const verbalMatch = text.match(/\bdalle?\s+(\d{1,2})(?::(\d{2}))?\s+(?:alle?|a)\s+(\d{1,2})(?::(\d{2}))?\b/);
  if (verbalMatch?.[1] && verbalMatch?.[3]) {
    const startHour = verbalMatch[1].padStart(2, "0");
    const startMin = String(verbalMatch[2] || "00").padStart(2, "0");
    const endHour = verbalMatch[3].padStart(2, "0");
    const endMin = String(verbalMatch[4] || "00").padStart(2, "0");
    return `${startHour}:${startMin} - ${endHour}:${endMin}`;
  }

  return null;
}

function isStaffPlanningExecuteFollowUp(text: string) {
  return [
    /^\bok\b$/,
    /^\bok fallo\b$/,
    /^\bok f\S*llo\b$/,
    /^\bfallo tu\b$/,
    /^\bok vai\b$/,
    /^\bok preparali\b$/,
    /^\bok fai i turni\b$/,
    /^\bpreparali\b$/,
    /^\bfai i turni\b$/,
    /^\bvai\b$/,
    /^\bvai pure\b$/,
    /^\bvai impostali\b$/,
    /^\bimpostali\b$/,
    /^\bprocedi\b$/,
    /^\bprocedi pure\b$/,
    /^\bfalli\b$/,
    /^\bcreali\b$/,
  ].some((pattern) => pattern.test(text));
}

function isStaffPlanningPageArrivalFollowUp(text: string) {
  return [
    /\bnon hai scritto nulla\b/,
    /\bnon hai ancora scritto nulla\b/,
    /\bmi hai portato nella pagina\b/,
    /\bsiamo nella pagina\b/,
    /\bti ho gia scritto\b/,
    /^\be adesso\b$/,
    /^\bora\b$/,
    /^\bok e ora\b$/,
    /\bcosa faccio adesso\b/,
    /\bche faccio adesso\b/,
    /\bper reparto\b/,
    /\bcucina\b/,
    /\bsala\b/,
    /\bbar\b/,
    /\b\d{1,2}\s*-\s*\d{1,2}\b/,
  ].some((pattern) => pattern.test(text));
}

function isStaffPlanningDepartmentFollowUp(text: string) {
  return (
    /\bpartiamo dal reparto\b/.test(text) ||
    /\breparto\s+(sala|cucina|bar|accoglienza)\b/.test(text) ||
    /\bper reparto\b/.test(text) ||
    /\bper tutti quell[io] della\b/.test(text) ||
    /\bcambia(re|mo)? reparto\b/.test(text) ||
    /\bfalli per\b/.test(text) ||
    /\bpreparali per\b/.test(text) ||
    /\btutti i ruoli\b/.test(text) ||
    /\bquali ruoli\b/.test(text) ||
    /\bcon quali ruoli\b/.test(text) ||
    /\btu non puoi farlo\b/.test(text) ||
    /\bturni\b/.test(text) ||
    /\b\d{1,2}\s*-\s*\d{1,2}\b/.test(text) ||
    !!readStaffPlanningDepartment(text) ||
    !!readStaffPlanningTimeRange(text)
  );
}

function isStaffPlanningExplanationFollowUp(text: string) {
  return (
    /\bcosa intendi\b/.test(text) ||
    /\bche intendi\b/.test(text) ||
    /\bcosa vuol dire\b/.test(text) ||
    /\bche vuol dire\b/.test(text)
  );
}

function isStaffPlanningUniformShiftFollowUp(text: string) {
  return (
    /\bstesso orario\b/.test(text) ||
    /\btutti entrano\b/.test(text) ||
    /\btutti escono\b/.test(text) ||
    /\bentrano ed escono allo stesso orario\b/.test(text) ||
    /\bdall inizio alla fine\b/.test(text) ||
    /\bdall'inizio alla fine\b/.test(text) ||
    /\btutto lo staff e presente\b/.test(text) ||
    /\btutto lo staff è presente\b/.test(text)
  );
}

function isOnStaffSchedule(uiContext?: AssistantUiContext | null) {
  const pathname = normalizeAgendaUi(uiContext?.pathname);
  const pageKey = normalizeAgendaUi(uiContext?.pageKey);
  const moduleKey = normalizeAgendaUi(uiContext?.moduleKey);

  return (
    pathname.includes("/admin/staff/schedule") ||
    pageKey === "admin__staff__schedule" ||
    moduleKey === "staff_schedule"
  );
}

function getLocalIsoDate(base: Date = new Date()) {
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addLocalDays(baseIso: string, deltaDays: number) {
  const [y, m, d] = baseIso.split("-").map((value) => Number(value));
  if (!y || !m || !d) return baseIso;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalIsoDate(dt);
}

function buildStaffPlanningNavigateTarget(timeframe?: TaskAgenda["timeframe"]) {
  if (timeframe === "today") {
    return `/admin/staff/schedule?date=${encodeURIComponent(getLocalIsoDate())}`;
  }

  if (timeframe === "tomorrow") {
    return `/admin/staff/schedule?date=${encodeURIComponent(addLocalDays(getLocalIsoDate(), 1))}`;
  }

  return "/admin/staff/schedule";
}

function buildStaffAddOpenReply() {
  return "Certo. Ti aiuto ad aggiungere il membro nello staff. Il primo passo e aprire la scheda nuovo dipendente. Dimmi solo se vuoi che ti guidi dal primo click.";
}

function buildStaffAddFirstClickReply() {
  return 'Va bene, ti guido io dal primo click. Apri la sezione staff e usa il pulsante per aggiungere un nuovo dipendente. Quando hai la scheda davanti, scrivimi solo "ci sono".';
}

function buildStaffAddFormReply() {
  return "Perfetto. Adesso inserisci i dati essenziali del nuovo membro: nome, ruolo e contatto. Quando arrivi al salvataggio, scrivimi pure \"ho salvato\" oppure dimmi subito se qualcosa si blocca.";
}

function buildStaffAddPostSaveReply() {
  return 'Perfetto. Adesso torna all\'elenco staff e controlla se il nuovo membro compare con ruolo e contatto corretti. Se non lo vedi, scrivimi solo "non compare".';
}

function buildStaffAddVisibilityReply() {
  return "Va bene, restiamo li. Prima cosa: aggiorna l'elenco staff oppure torna alla lista se sei ancora dentro la scheda. Se ancora non compare, controlliamo subito filtro, ruolo e stato del nuovo membro.";
}

function buildStaffPlanningInitialReply() {
  return "Sì, ti aiuto a preparare i turni. Partiamo da una cosa sola: li vuoi costruire per oggi, per domani oppure per tutta la settimana?";
}

function buildStaffPlanningTimeframeReply(timeframe: TaskAgenda["timeframe"]) {
  if (timeframe === "week") {
    return "Perfetto. Restiamo su tutta la settimana. Mi dici se vuoi costruirli sui prenotati già presenti oppure su una copertura standard dove manca ancora domanda?";
  }

  return "Perfetto. Restiamo su questo giorno. Mi dici se vuoi ragionare solo sul pranzo, solo sulla sera oppure su tutta la giornata?";
}

function buildStaffPlanningBasisReply(timeframe?: TaskAgenda["timeframe"]) {
  if (timeframe === "week") {
    return "Perfetto. Li impostiamo sui prenotati reali della settimana. Mi dici solo se vuoi una copertura unica per tutta la giornata oppure distinta tra pranzo e sera?";
  }

  return "Perfetto. Li impostiamo sui prenotati reali. Mi dici solo se vuoi costruirli per pranzo, per la sera oppure per tutta la giornata?";
}

function buildStaffPlanningStandardBasisReply(timeframe?: TaskAgenda["timeframe"]) {
  if (timeframe === "week") {
    return "Perfetto. Restiamo su una copertura standard per la settimana. Mi dici solo se vuoi una copertura unica per tutta la giornata oppure distinta tra pranzo e sera?";
  }

  return "Perfetto. Restiamo su una copertura standard. Mi dici solo se vuoi costruirli per pranzo, per la sera oppure per tutta la giornata?";
}

function buildStaffPlanningServiceMomentReply(args: {
  timeframe?: TaskAgenda["timeframe"];
  planningBasis?: TaskAgenda["planningBasis"];
  serviceMoment: NonNullable<TaskAgenda["serviceMoment"]>;
}) {
  const when =
    args.timeframe === "tomorrow"
      ? "domani"
      : args.timeframe === "today"
        ? "oggi"
        : args.timeframe === "week"
          ? "questa settimana"
          : "in questo momento";

  const moment =
    args.serviceMoment === "lunch"
      ? "pranzo"
      : args.serviceMoment === "dinner"
        ? "sera"
        : "tutta la giornata";

  if (args.planningBasis === "booked") {
    return `Va bene, allora lavoriamo su ${when}, ${moment}, partendo dai prenotati reali. Da qui possiamo costruire la squadra senza uscire dal piano turni.`;
  }

  if (args.planningBasis === "standard") {
    return `Va bene, allora impostiamo ${when}, ${moment}, con una copertura standard. Da qui possiamo iniziare a stendere una base squadra sensata.`;
  }

  return `Chiaro. Lavoriamo su ${when}, ${moment}. Mi dici solo se vuoi partire dai prenotati gia presenti oppure da una copertura standard?`;
}

function buildStaffPlanningExecutionReply(args: {
  timeframe?: TaskAgenda["timeframe"];
  planningBasis?: TaskAgenda["planningBasis"];
  serviceMoment?: TaskAgenda["serviceMoment"];
}) {
  const when =
    args.timeframe === "tomorrow"
      ? "domani"
      : args.timeframe === "today"
        ? "oggi"
        : args.timeframe === "week"
          ? "questa settimana"
          : "questo periodo";

  const moment =
    args.serviceMoment === "lunch"
      ? "pranzo"
      : args.serviceMoment === "dinner"
        ? "sera"
        : args.serviceMoment === "full_day"
          ? "tutta la giornata"
          : "servizio";

  const basis =
    args.planningBasis === "booked"
      ? "sui prenotati reali"
      : args.planningBasis === "standard"
        ? "su una copertura standard"
        : "sulla base che hai impostato";

  return `Va bene. Allora passiamo ai turni veri: ${when}, ${moment}, ${basis}. Ti porto nella schermata giusta e da li li impostiamo davvero.`;
}

function buildStaffPlanningOnScheduleReply(args: {
  timeframe?: TaskAgenda["timeframe"];
  planningBasis?: TaskAgenda["planningBasis"];
  serviceMoment?: TaskAgenda["serviceMoment"];
}) {
  const when =
    args.timeframe === "week"
      ? "questa settimana"
      : args.timeframe === "today"
        ? "oggi"
        : args.timeframe === "tomorrow"
          ? "domani"
          : "questo periodo";

  const moment =
    args.serviceMoment === "dinner"
      ? "sera"
      : args.serviceMoment === "lunch"
        ? "pranzo"
        : "servizio";

  const basis =
    args.planningBasis === "standard"
      ? "copertura standard"
      : args.planningBasis === "booked"
        ? "prenotati reali"
        : "base che hai scelto";

  if (args.timeframe === "week") {
    return `Per ${when}, ${moment}, su ${basis}, partirei dal primo giorno e stenderei una base serale pulita. Poi la replichiamo sugli altri giorni e correggiamo solo le serate piu pesanti.`;
  }

  return `Per ${when}, ${moment}, su ${basis}, il passo utile e stendere la base del turno dentro la schermata. Se vuoi restiamo qui e la chiudiamo senza uscire dai turni.`;
}

function buildStaffPlanningDepartmentDraftReply(text: string) {
  const department = readStaffPlanningDepartment(text);
  const slot = readStaffPlanningTimeRange(text);

  const dept =
    department === "kitchen"
      ? "cucina"
      : department === "dining_room"
        ? "sala"
        : department === "bar"
          ? "bar"
          : department === "hosting"
            ? "accoglienza"
            : "reparto";
  const isCorrection =
    /\banzi no\b/.test(text) ||
    /\bcambia(re|mo)? reparto\b/.test(text) ||
    /\bfalli per\b/.test(text);

  if (slot) {
    if (isCorrection) {
      return `Va bene, cambiamo reparto. Lasciamo stare il precedente e passiamo su ${dept}. Come base oraria stai dando ${slot}: nella schermata turni entra sul reparto ${dept} e usa questa fascia come primo taglio del servizio. Se vuoi, adesso chiudiamo quante persone servono.`;
    }

    return `Perfetto. Per ${dept} la base che mi stai dando e ${slot}. Dentro la schermata turni entra sul reparto ${dept} e usa questa fascia come prima base del servizio. Se vuoi, nel messaggio dopo chiudiamo quante persone mettere e con quali ruoli.`;
  }

  if (isCorrection) {
    return `Va bene, cambiamo reparto e passiamo su ${dept}. Restiamo dentro i turni e costruiamo da li la nuova base. Dimmi solo la fascia oraria che vuoi tenere su ${dept}.`;
  }

  return `Perfetto, allora partiamo dal reparto ${dept}. Restiamo dentro i turni e costruiamo la base da li. Dimmi solo la fascia oraria che vuoi tenere su ${dept}.`;
}

function buildStaffPlanningDepartmentStateReply(args: {
  department?: TaskAgenda["department"];
  timeRange?: string;
  corrected?: boolean;
}) {
  const dept =
    args.department === "kitchen"
      ? "cucina"
      : args.department === "dining_room"
        ? "sala"
        : args.department === "bar"
          ? "bar"
          : args.department === "hosting"
            ? "accoglienza"
            : "reparto";

  if (args.department && args.timeRange && args.corrected) {
    return `Va bene, cambiamo e restiamo su ${dept}. Come fascia teniamo ${args.timeRange}. Da qui continuiamo sui turni senza uscire dal piano. Se vuoi, adesso chiudiamo quante persone servono su ${dept}.`;
  }

  if (args.department && args.timeRange) {
    return `Perfetto. Su ${dept} teniamo ${args.timeRange}. Da qui continuiamo sui turni e chiudiamo la base del servizio. Se vuoi, nel messaggio dopo definiamo persone e ruoli.`;
  }

  if (args.department) {
    return `Va bene, allora spostiamoci su ${dept}. Restiamo sui turni. Dimmi solo la fascia oraria che vuoi tenere su ${dept}.`;
  }

  if (args.timeRange) {
    return `Perfetto. Come fascia teniamo ${args.timeRange}. Mi dici solo su quale reparto la vuoi applicare?`;
  }

  return "Va bene, restiamo sui turni. Dimmi solo reparto e fascia oraria e chiudiamo la base.";
}

function buildStaffPlanningAutomationBoundaryReply() {
  return "Sì. Ti preparo la proposta Nora dentro Turni usando nomi, reparti, aree e figure reali. Scriviamo solo le righe sicure; quelle dubbie restano da confermare prima di applicarle.";
}

function buildStaffPlanningTeamScopeReply(args: {
  department?: TaskAgenda["department"];
  timeRange?: string;
}) {
  const dept =
    args.department === "kitchen"
      ? "cucina"
      : args.department === "dining_room"
        ? "sala"
        : args.department === "bar"
          ? "bar"
          : args.department === "hosting"
            ? "accoglienza"
            : "reparto";

  if (args.department && args.timeRange) {
    return `Chiaro. Teniamo tutta la squadra su ${dept} nella fascia ${args.timeRange}. Adesso il passo utile e chiudere quante persone servono davvero e chi apre o chi chiude.`;
  }

  if (args.department) {
    return `Chiaro. Restiamo su tutta la squadra del reparto ${dept}. Dimmi solo la fascia oraria che vuoi tenere e chiudiamo la base.`;
  }

  return "Va bene. Restiamo su tutta la squadra. Dimmi reparto e fascia oraria e chiudiamo la base del turno.";
}

function buildStaffPlanningRolesReply(args: {
  department?: TaskAgenda["department"];
  timeRange?: string;
}) {
  const dept =
    args.department === "kitchen"
      ? "cucina"
      : args.department === "dining_room"
        ? "sala"
        : args.department === "bar"
          ? "bar"
          : args.department === "hosting"
            ? "accoglienza"
            : "reparto";

  if (args.department && args.timeRange) {
    return `Va bene. Su ${dept} nella fascia ${args.timeRange} possiamo tenere tutti i ruoli del servizio. Il passo dopo e decidere quante persone servono davvero su quel blocco.`;
  }

  if (args.department) {
    return `Va bene. Su ${dept} possiamo tenere tutti i ruoli. Dimmi solo la fascia oraria e chiudiamo la base del blocco.`;
  }

  return "Va bene. Possiamo tenere tutti i ruoli, ma prima chiudiamo reparto e fascia oraria.";
}

function buildStaffPlanningPeopleReply(args: {
  department?: TaskAgenda["department"];
  timeRange?: string;
}) {
  const dept =
    args.department === "kitchen"
      ? "cucina"
      : args.department === "dining_room"
        ? "sala"
        : args.department === "bar"
          ? "bar"
          : args.department === "hosting"
            ? "accoglienza"
            : "reparto";

  if (args.department && args.timeRange) {
    return `Va bene. Su ${dept} nella fascia ${args.timeRange} teniamo tutta la squadra del blocco. A questo punto resta solo da distribuire bene aperture, chiusure e appoggi.`;
  }

  if (args.department) {
    return `Va bene. Su ${dept} teniamo tutta la squadra del blocco. Se vuoi, adesso chiudiamo anche la fascia oraria.`;
  }

  return "Va bene. Teniamo tutta la squadra del blocco. Dimmi solo reparto e fascia e chiudiamo la base.";
}

function buildStaffPlanningRestartFromDepartmentReply(args: {
  department?: TaskAgenda["department"];
  timeRange?: string;
}) {
  const dept =
    args.department === "kitchen"
      ? "cucina"
      : args.department === "dining_room"
        ? "sala"
        : args.department === "bar"
          ? "bar"
          : args.department === "hosting"
            ? "accoglienza"
            : "reparto";

  if (args.department && args.timeRange) {
    return `Va bene, ripartiamo da ${dept}. Al momento la base che abbiamo e ${args.timeRange}. Da qui possiamo distribuire aperture, chiusure e appoggi senza uscire dai turni.`;
  }

  if (args.department) {
    return `Va bene, ripartiamo da ${dept}. Dimmi la fascia oraria che vuoi tenere e chiudiamo la base del blocco.`;
  }

  return "Va bene, ripartiamo dal reparto. Dimmi quale vuoi impostare e poi chiudiamo fascia, persone e ruoli.";
}

function buildStaffPlanningTermExplanationReply(args: {
  department?: TaskAgenda["department"];
  timeRange?: string;
  text: string;
}) {
  const dept =
    args.department === "kitchen"
      ? "cucina"
      : args.department === "dining_room"
        ? "sala"
        : args.department === "bar"
          ? "bar"
          : args.department === "hosting"
            ? "accoglienza"
            : "reparto";

  if (/\baperture\b/.test(args.text) || /\bchiusure\b/.test(args.text) || /\bappoggi\b/.test(args.text)) {
    return `Intendo questo: su ${dept}, nella fascia ${args.timeRange || "che hai impostato"}, devi decidere chi apre il blocco delle 17, chi resta fino alla chiusura dell'01 e chi entra come supporto nelle ore piu forti senza coprire tutto il turno.`;
  }

  return `Restiamo su ${dept}. Se qualcosa non ti torna, lo spacchiamo in tre pezzi semplici: fascia, persone e ruoli.`;
}

function buildStaffPlanningUniformShiftReply(args: {
  department?: TaskAgenda["department"];
  timeRange?: string;
}) {
  const dept =
    args.department === "kitchen"
      ? "cucina"
      : args.department === "dining_room"
        ? "sala"
        : args.department === "bar"
          ? "bar"
          : args.department === "hosting"
            ? "accoglienza"
            : "reparto";

  if (args.department && args.timeRange) {
    return `Va bene. Su ${dept} teniamo tutti con la stessa fascia ${args.timeRange}, quindi niente aperture o chiusure separate. Da qui il passo dopo e solo capire se questa base ti basta anche nei giorni piu pesanti.`;
  }

  return "Va bene. Teniamo tutti sullo stesso orario. Dimmi solo reparto e fascia e chiudiamo la base.";
}

function buildRestaurantSetupInitialReply() {
  return "Sì, ti aiuto a impostare la base del ristorante per renderlo operativo. Partiamo da una cosa sola: vuoi chiudere prima anagrafica del locale, sale e tavoli, orari e prenotazioni oppure staff?";
}

export function buildTaskAgendaFlowSuggested(args: {
  activeFlowType?: string | null;
  existingData?: Record<string, unknown> | null;
  agenda: TaskAgenda;
  uiContext?: AssistantUiContext | null;
  userMessage?: string | null;
  restaurantId?: string | null;
}) {
  const existingTaskState = readTaskState({
    type: String(args.activeFlowType || "generic_operational_support"),
    step: 1,
    data:
      args.existingData && typeof args.existingData === "object"
        ? args.existingData
        : {},
  });

  const taskState = buildTaskStateFromAgenda({
    agenda: args.agenda,
    activeFlowType: args.activeFlowType,
    existingTaskState,
    uiContext: args.uiContext,
    userMessage: args.userMessage,
    restaurantId: args.restaurantId,
    sourceOrigin: "task_agenda",
  });

  return {
    type: String(args.activeFlowType || "generic_operational_support"),
    data: buildTaskStateFlowData({
      existingData: args.existingData,
      agenda: args.agenda,
      taskState,
    }),
  };
}

export function detectTaskAgendaDecision(args: {
  userMessage: string;
  activeFlow?: ActiveFlow | null;
  uiContext?: AssistantUiContext | null;
  clientRecentTurn?: ClientRecentTurnAgendaSeed;
  clientOperationalSnapshot?: ClientOperationalSnapshotAgendaSeed;
}): TaskAgendaDecision {
  const text = normalizeAgendaText(args.userMessage);
  const explicitModuleCommand = classifyExplicitModuleCommand({
    message: args.userMessage,
    uiContext: args.uiContext,
  });
  if (explicitModuleCommand) {
    return {
      detected: false,
      agenda: null,
      answer: null,
      activeFlowType: null,
      reason: `explicit_${explicitModuleCommand.kind}_overrides_task_agenda`,
    };
  }

  const existingTaskState = readTaskState(args.activeFlow);
  const existingAgenda =
    getTaskAgenda(args.activeFlow) ||
    inferAgendaFromTaskState(existingTaskState) ||
    inferAgendaFromPendingContract(args.activeFlow) ||
    inferAgendaFromActiveFlow(args.activeFlow) ||
    inferAgendaFromClientOperationalSnapshot(
      args.clientOperationalSnapshot ?? null,
    ) ||
    inferAgendaFromClientRecentTurn({
      clientRecentTurn: args.clientRecentTurn ?? null,
      userText: text,
    }) ||
    inferAgendaFromUiContext(args.uiContext);

  const timeframeFromMessage = readTimeframe(text);
  const planningBasisBooked = hasPlanningBasisBooked(text);
  const planningBasisStandard = hasPlanningBasisStandard(text);
  const serviceMomentFromMessage = readServiceMoment(text);
  const departmentFromMessage = readStaffPlanningDepartment(text);
  const timeRangeFromMessage = readStaffPlanningTimeRange(text);
  const staffStrategyIntent = detectNoraStaffStrategyIntent(text);

  if (isStrongOperationalDomainOverride(text)) {
    return {
      detected: false,
      agenda: null,
      answer: null,
      activeFlowType: null,
      reason: "strong_operational_domain_overrides_task_agenda",
    };
  }

  if (staffStrategyIntent.detected) {
    const strategyAgenda: TaskAgenda = {
      kind: "staff_planning",
      step:
        staffStrategyIntent.timeframe && staffStrategyIntent.planningBasis
          ? staffStrategyIntent.serviceMoment
            ? "ready_to_prepare"
            : "awaiting_service_moment"
          : staffStrategyIntent.timeframe
            ? "awaiting_planning_basis"
            : "awaiting_time_scope",
      topic: "staff",
      timeframe: staffStrategyIntent.timeframe || undefined,
      planningBasis: staffStrategyIntent.planningBasis || undefined,
      serviceMoment: staffStrategyIntent.serviceMoment || undefined,
      department:
        staffStrategyIntent.departments.length === 1
          ? staffStrategyIntent.departments[0]
          : undefined,
      timeRange: timeRangeFromMessage || undefined,
    };

    return {
      detected: true,
      agenda: strategyAgenda,
      answer: buildNoraStaffStrategyOpeningReply({
        intent: staffStrategyIntent,
        uiContext: args.uiContext,
      }),
      activeFlowType: "staff_planning",
      reason: "staff_strategy_owner_request_overrides_module_context",
    };
  }

  if (existingAgenda?.kind === "staff_add_member") {
    if (existingAgenda.step === "awaiting_open" && isStaffFirstClickFollowUp(text)) {
      return {
        detected: true,
        agenda: { ...existingAgenda, step: "awaiting_form_presence" },
        answer: buildStaffAddFirstClickReply(),
        activeFlowType: "generic_operational_support",
        reason: "staff_add_member_first_click_agenda_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_form_presence" &&
      isStaffPresenceFollowUp(text)
    ) {
      return {
        detected: true,
        agenda: { ...existingAgenda, step: "awaiting_form_fill" },
        answer: buildStaffAddFormReply(),
        activeFlowType: "generic_operational_support",
        reason: "staff_add_member_form_presence_agenda_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_form_fill" &&
      isStaffSaveFollowUp(text)
    ) {
      return {
        detected: true,
        agenda: { ...existingAgenda, step: "awaiting_post_save_check" },
        answer: buildStaffAddPostSaveReply(),
        activeFlowType: "generic_operational_support",
        reason: "staff_add_member_post_save_agenda_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_post_save_check" &&
      isStaffVisibilityBlocker(text)
    ) {
      return {
        detected: true,
        agenda: { ...existingAgenda, step: "awaiting_visibility_resolution" },
        answer: buildStaffAddVisibilityReply(),
        activeFlowType: "generic_operational_support",
        reason: "staff_add_member_visibility_blocker_agenda_consumed",
      };
    }
  }

  if (existingAgenda?.kind === "staff_planning") {
    const canExecutePlanning =
      !!existingAgenda.timeframe &&
      !!existingAgenda.planningBasis &&
      !!existingAgenda.serviceMoment;

    if (isStaffPlanningUniformShiftFollowUp(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step:
            canExecutePlanning || existingAgenda.step === "ready_to_prepare"
              ? "ready_to_prepare"
              : existingAgenda.step,
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        },
        answer: buildStaffPlanningUniformShiftReply({
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_uniform_shift_consumed",
      };
    }

    if (isStaffPlanningExplanationFollowUp(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step:
            canExecutePlanning || existingAgenda.step === "ready_to_prepare"
              ? "ready_to_prepare"
              : existingAgenda.step,
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        },
        answer: buildStaffPlanningTermExplanationReply({
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
          text,
        }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_term_explanation_consumed",
      };
    }

    if (/\bpartiamo dal reparto\b/.test(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step:
            canExecutePlanning || existingAgenda.step === "ready_to_prepare"
              ? "ready_to_prepare"
              : existingAgenda.step,
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        },
        answer: buildStaffPlanningRestartFromDepartmentReply({
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_restart_from_department_consumed",
      };
    }

    if (
      /^\btutte\b$|^\btutti\b$|^\btutti loro\b$|^\btutta la squadra\b$/.test(text) ||
      /\bmettile tutte\b/.test(text) ||
      /\bmettile tutte\b/.test(text)
    ) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step:
            canExecutePlanning || existingAgenda.step === "ready_to_prepare"
              ? "ready_to_prepare"
              : existingAgenda.step,
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        },
        answer: buildStaffPlanningPeopleReply({
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_people_scope_agenda_consumed",
      };
    }

    if (/\btutti i ruoli\b|\bquali ruoli\b|\bcon quali ruoli\b/.test(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step:
            canExecutePlanning || existingAgenda.step === "ready_to_prepare"
              ? "ready_to_prepare"
              : existingAgenda.step,
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        },
        answer: buildStaffPlanningRolesReply({
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_roles_agenda_consumed",
      };
    }

    if (isOnStaffSchedule(args.uiContext) && isStaffPlanningExecuteFollowUp(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: existingAgenda.step || "ready_to_prepare",
        },
        answer: buildStaffPlanningAutomationBoundaryReply(),
        action: {
          type: "navigate",
          target: buildStaffPlanningNavigateTarget(existingAgenda.timeframe),
        },
        activeFlowType: "staff_planning",
        reason: "staff_planning_schedule_execute_boundary_consumed",
      };
    }

    if (
      canExecutePlanning &&
      existingAgenda.step === "ready_to_prepare" &&
      (isOnStaffSchedule(args.uiContext) || isStaffPlanningDepartmentFollowUp(text)) &&
      (isStaffPlanningPageArrivalFollowUp(text) || isStaffPlanningDepartmentFollowUp(text))
    ) {
      if (/\btu non puoi farlo\b/.test(text)) {
        return {
          detected: true,
          agenda: {
            ...existingAgenda,
            step: "ready_to_prepare",
          },
          answer: buildStaffPlanningAutomationBoundaryReply(),
          activeFlowType: "staff_planning",
          reason: "staff_planning_automation_boundary_consumed",
        };
      }

      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: "ready_to_prepare",
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        },
        answer:
          departmentFromMessage || timeRangeFromMessage
            ? buildStaffPlanningDepartmentStateReply({
                department: departmentFromMessage || existingAgenda.department,
                timeRange: timeRangeFromMessage || existingAgenda.timeRange,
                corrected:
                  /\banzi no\b/.test(text) ||
                  /\bcambia(re|mo)? reparto\b/.test(text) ||
                  /\bfalli per\b/.test(text),
              })
            : /\bper reparto\b|\bcucina\b|\bsala\b|\bbar\b|\b\d{1,2}\s*-\s*\d{1,2}\b/.test(text)
              ? buildStaffPlanningDepartmentDraftReply(text)
            : buildStaffPlanningOnScheduleReply({
                timeframe: existingAgenda.timeframe,
                planningBasis: existingAgenda.planningBasis,
                serviceMoment: existingAgenda.serviceMoment,
              }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_schedule_arrival_followup_consumed",
      };
    }

    if (canExecutePlanning && isStaffPlanningExecuteFollowUp(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: "ready_to_prepare",
        },
        answer: buildStaffPlanningExecutionReply({
          timeframe: existingAgenda.timeframe,
          planningBasis: existingAgenda.planningBasis,
          serviceMoment: existingAgenda.serviceMoment,
        }),
        action: {
          type: "navigate",
          target: buildStaffPlanningNavigateTarget(existingAgenda.timeframe),
        },
        activeFlowType: "staff_planning",
        reason: "staff_planning_execution_agenda_consumed",
      };
    }

    if (hasPlanningScopeAll(text) || /\bper tutti quell[io] della\b/.test(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step:
            existingAgenda.timeframe &&
            existingAgenda.planningBasis &&
            existingAgenda.serviceMoment
              ? "ready_to_prepare"
              : existingAgenda.step,
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        },
        answer: buildStaffPlanningTeamScopeReply({
          department: departmentFromMessage || existingAgenda.department,
          timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_team_scope_agenda_consumed",
      };
    }

    if (timeframeFromMessage) {
      const maybeAgenda: TaskAgenda = {
        ...existingAgenda,
        timeframe: timeframeFromMessage,
        planningBasis: planningBasisBooked
          ? "booked"
          : planningBasisStandard
            ? "standard"
            : existingAgenda.planningBasis,
        serviceMoment: serviceMomentFromMessage || existingAgenda.serviceMoment,
        department: departmentFromMessage || existingAgenda.department,
        timeRange: timeRangeFromMessage || existingAgenda.timeRange,
        step:
          (planningBasisBooked || planningBasisStandard || existingAgenda.planningBasis) &&
          (serviceMomentFromMessage || existingAgenda.serviceMoment)
            ? "ready_to_prepare"
            : (planningBasisBooked || planningBasisStandard || existingAgenda.planningBasis)
              ? "awaiting_service_moment"
              : timeframeFromMessage === "week"
                ? "awaiting_planning_basis"
                : "awaiting_service_moment",
      };

      if (maybeAgenda.planningBasis && maybeAgenda.serviceMoment) {
        return {
          detected: true,
          agenda: maybeAgenda,
          answer: buildStaffPlanningServiceMomentReply({
            timeframe: maybeAgenda.timeframe,
            planningBasis: maybeAgenda.planningBasis,
            serviceMoment: maybeAgenda.serviceMoment,
          }),
          activeFlowType: "staff_planning",
          reason: "staff_planning_compound_timeframe_agenda_consumed",
        };
      }

      return {
        detected: true,
        agenda: maybeAgenda,
        answer: buildStaffPlanningTimeframeReply(timeframeFromMessage),
        activeFlowType: "staff_planning",
        reason: "staff_planning_timeframe_agenda_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_service_moment" ||
      existingAgenda.step === "awaiting_time_scope" ||
      existingAgenda.step === "awaiting_planning_basis"
    ) {
      const serviceMoment = serviceMomentFromMessage;
      if (serviceMoment) {
        return {
          detected: true,
          agenda: {
            ...existingAgenda,
            serviceMoment,
            step:
              planningBasisBooked ||
              planningBasisStandard ||
              existingAgenda.planningBasis === "booked" ||
              existingAgenda.planningBasis === "standard"
                ? "ready_to_prepare"
                : existingAgenda.timeframe === "week"
                  ? "awaiting_planning_basis"
                  : "awaiting_time_scope",
            planningBasis: planningBasisBooked
              ? "booked"
              : planningBasisStandard
                ? "standard"
                : existingAgenda.planningBasis,
            timeframe: timeframeFromMessage || existingAgenda.timeframe,
            department: departmentFromMessage || existingAgenda.department,
            timeRange: timeRangeFromMessage || existingAgenda.timeRange,
          },
          answer: buildStaffPlanningServiceMomentReply({
            timeframe: timeframeFromMessage || existingAgenda.timeframe,
            planningBasis:
              planningBasisBooked
                ? "booked"
                : planningBasisStandard
                  ? "standard"
                  : existingAgenda.planningBasis,
            serviceMoment,
          }),
          activeFlowType: "staff_planning",
          reason: "staff_planning_service_moment_agenda_consumed",
        };
      }
    }

    if (planningBasisBooked) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: "awaiting_service_moment",
          planningBasis: "booked",
        },
        answer: buildStaffPlanningBasisReply(existingAgenda.timeframe),
        activeFlowType: "staff_planning",
        reason: "staff_planning_booked_basis_agenda_consumed",
      };
    }

    if (planningBasisStandard) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: "awaiting_service_moment",
          planningBasis: "standard",
        },
        answer: buildStaffPlanningStandardBasisReply(existingAgenda.timeframe),
        activeFlowType: "staff_planning",
        reason: "staff_planning_standard_basis_agenda_consumed",
      };
    }

    if (hasPlanningScopeAll(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: "awaiting_planning_basis",
        },
        answer:
          "Va bene, lavoriamo su tutta la squadra. Mi dici solo se vuoi costruire i turni sui prenotati gia presenti oppure su una copertura standard?",
        activeFlowType: "staff_planning",
        reason: "staff_planning_full_team_scope_agenda_consumed",
      };
    }
  }

  if (existingAgenda?.kind === "restaurant_setup") {
    const existingIdentityDraft =
      existingTaskState && existingTaskState.collectedFacts
        ? safeSetupIdentityDraft(
            existingTaskState.collectedFacts as Record<string, unknown>,
          )
        : {};
    const existingAreasTablesDraft =
      existingTaskState && existingTaskState.collectedFacts
        ? safeSetupAreasTablesDraft(
            existingTaskState.collectedFacts as Record<string, unknown>,
          )
        : {};
    const existingBookingRulesDraft =
      existingTaskState && existingTaskState.collectedFacts
        ? safeSetupBookingRulesDraft(
            existingTaskState.collectedFacts as Record<string, unknown>,
          )
        : {};
    const existingTeamAccessDraft =
      existingTaskState && existingTaskState.collectedFacts
        ? safeSetupTeamAccessDraft(
            existingTaskState.collectedFacts as Record<string, unknown>,
          )
        : {};
    const currentIdentityDraft = extractSetupIdentityDraft(
      text,
      existingIdentityDraft,
    );
    const currentAreasTablesDraft = extractSetupAreasTablesDraft(
      text,
      existingAreasTablesDraft,
    );
    const currentBookingRulesDraft = extractSetupBookingRulesDraft(
      text,
      existingBookingRulesDraft,
    );
    const currentTeamAccessDraft = extractSetupTeamAccessDraft(
      text,
      existingTeamAccessDraft,
    );
    const setupScope = readRestaurantSetupScope(text);

    if (existingAgenda.step === "awaiting_setup_scope" && setupScope) {
      if (setupScope === "staff") {
        return {
          detected: true,
          agenda: existingAgenda,
          answer: buildRestaurantSetupScopeReply(setupScope),
          activeFlowType: "generic_operational_support",
          reason: "restaurant_setup_staff_redirect_consumed",
        };
      }

      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step:
            setupScope === "identity"
              ? "awaiting_setup_identity"
              : setupScope === "areas_tables"
                ? "awaiting_setup_areas_tables"
                : setupScope === "booking_rules"
                  ? "awaiting_setup_booking_rules"
                  : "awaiting_setup_team_access",
          topic: "setup",
        },
        answer: buildRestaurantSetupScopeReply(setupScope),
        activeFlowType: "generic_operational_support",
        reason: "restaurant_setup_scope_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_setup_identity" &&
      (isSetupIdentityResetRequest(text) ||
        /\b(nome|indirizzo|contatti|telefono|email|locale)\b/.test(text) ||
        /\b(scrivi|scrivimi|me li scrivi|mettili giu|mettimi giu)\b/.test(text) ||
        didSetupIdentityDraftProgress({
          previous: existingIdentityDraft,
          current: currentIdentityDraft,
        }) ||
        /^\bok\b$/.test(text) ||
        /^\bperfetto\b$/.test(text))
    ) {
      const keepIdentityOpen =
        !hasCompleteSetupIdentityDraft(currentIdentityDraft) ||
        /\b(scrivi|scrivimi|me li scrivi|mettili giu|mettimi giu)\b/.test(text);

      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: keepIdentityOpen
            ? "awaiting_setup_identity"
            : "ready_to_configure_setup",
        },
        answer: isSetupIdentityResetRequest(text)
          ? buildRestaurantSetupIdentityResetReply()
          : hasAnySetupIdentityDraft(currentIdentityDraft)
          ? buildRestaurantSetupIdentityDraftReply({
              text,
              draft: currentIdentityDraft,
            })
          : buildRestaurantSetupIdentityReply(),
        activeFlowType: "generic_operational_support",
        reason: "restaurant_setup_identity_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_setup_areas_tables" &&
      shouldConsumeSetupAreasTablesFollowUp({
        text,
        previous: existingAreasTablesDraft,
        current: currentAreasTablesDraft,
      })
    ) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: hasCompleteSetupAreasTablesDraft(currentAreasTablesDraft)
            ? "ready_to_configure_setup"
            : "awaiting_setup_areas_tables",
        },
        answer: buildRestaurantSetupAreasTablesReply(currentAreasTablesDraft),
        activeFlowType: "generic_operational_support",
        reason: "restaurant_setup_areas_tables_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_setup_booking_rules" &&
      shouldConsumeSetupBookingRulesFollowUp({
        text,
        previous: existingBookingRulesDraft,
        current: currentBookingRulesDraft,
      })
    ) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: hasCompleteSetupBookingRulesDraft(currentBookingRulesDraft)
            ? "ready_to_configure_setup"
            : "awaiting_setup_booking_rules",
        },
        answer: buildRestaurantSetupBookingRulesReply(currentBookingRulesDraft),
        activeFlowType: "generic_operational_support",
        reason: "restaurant_setup_booking_rules_consumed",
      };
    }

    if (
      existingAgenda.step === "awaiting_setup_team_access" &&
      shouldConsumeSetupTeamAccessFollowUp({
        text,
        previous: existingTeamAccessDraft,
        current: currentTeamAccessDraft,
      })
    ) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: hasCompleteSetupTeamAccessDraft(currentTeamAccessDraft)
            ? "ready_to_configure_setup"
            : "awaiting_setup_team_access",
        },
        answer: buildRestaurantSetupTeamAccessReply(currentTeamAccessDraft),
        activeFlowType: "generic_operational_support",
        reason: "restaurant_setup_team_access_consumed",
      };
    }

    if (
      existingAgenda.step === "ready_to_configure_setup" &&
      (setupScope ||
        isSetupShortAdvanceFollowUp(text) ||
        isSetupShortCorrectionFollowUp(text) ||
        /^\b(ok|va bene|perfetto|si|sì)\b$/.test(text))
    ) {
      return {
        detected: true,
        agenda:
          setupScope && setupScope !== "staff"
            ? {
                ...existingAgenda,
                step:
                  setupScope === "identity"
                    ? "awaiting_setup_identity"
                    : setupScope === "areas_tables"
                    ? "awaiting_setup_areas_tables"
                    : setupScope === "booking_rules"
                      ? "awaiting_setup_booking_rules"
                      : "awaiting_setup_team_access",
              }
            : existingAgenda,
        answer: buildRestaurantSetupReadyReply(
          setupScope || null,
          typeof existingTaskState?.collectedFacts?.setupScope === "string"
            ? String(existingTaskState.collectedFacts.setupScope)
            : null,
        ),
        activeFlowType: "generic_operational_support",
        reason: "restaurant_setup_ready_followup_consumed",
      };
    }
  }

  if (existingAgenda?.kind === "reservation_management") {
    const timeframe = timeframeFromMessage ?? existingAgenda.timeframe ?? undefined;
    const reservationFocus =
      readReservationManagementFocus(text) ??
      existingAgenda.reservationFocus ??
      undefined;
    const serviceMoment =
      serviceMomentFromMessage ?? existingAgenda.serviceMoment ?? undefined;
    const canExecuteReservations =
      !!timeframe || reservationFocus === "checkin" || reservationFocus === "customers";

    if (timeframeFromMessage) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          timeframe,
          reservationFocus,
          serviceMoment,
          step: "ready_to_prepare",
          topic: "reservations",
        },
        answer: buildReservationManagementTimeframeReply({
          timeframe,
          reservationFocus,
          serviceMoment,
        }),
        activeFlowType: "generic_operational_support",
        reason: "reservation_management_timeframe_agenda_consumed",
      };
    }

    if (serviceMomentFromMessage) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          timeframe,
          reservationFocus,
          serviceMoment,
          step: canExecuteReservations ? "ready_to_prepare" : "awaiting_time_scope",
          topic: "reservations",
        },
        answer: canExecuteReservations
          ? buildReservationManagementStateReply({
              timeframe,
              reservationFocus,
              serviceMoment,
              corrected:
                /\banzi\b/.test(text) ||
                /\bsolo\b/.test(text) ||
                /\bcambia\b/.test(text),
            })
          : "Va bene. Teniamo solo quel servizio. Mi dici adesso se guardiamo oggi, domani oppure la settimana?",
        activeFlowType: "generic_operational_support",
        reason: "reservation_management_service_moment_agenda_consumed",
      };
    }

    if (
      canExecuteReservations &&
      existingAgenda.step === "ready_to_prepare" &&
      !isStrongOperationalDomainOverride(text) &&
      (isOnReservationsModule(args.uiContext) || isReservationPageArrivalFollowUp(text))
    ) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          timeframe,
          reservationFocus,
          serviceMoment,
          step: "ready_to_prepare",
          topic: "reservations",
        },
        answer: buildReservationManagementOnModuleReply({
          timeframe,
          reservationFocus,
          serviceMoment,
        }),
        activeFlowType: "generic_operational_support",
        reason: "reservation_management_module_arrival_consumed",
      };
    }

    if (canExecuteReservations && isReservationExecuteFollowUp(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          timeframe,
          reservationFocus,
          serviceMoment,
          step: "ready_to_prepare",
          topic: "reservations",
        },
        answer: buildReservationManagementTimeframeReply({
          timeframe,
          reservationFocus,
          serviceMoment,
        }),
        action: {
          type: "navigate",
          target:
            reservationFocus === "calendar"
              ? "/admin/calendar"
              : reservationFocus === "checkin"
                ? "/admin/checkin"
                : reservationFocus === "customers"
                  ? "/admin/customers"
                  : "/admin/reservations/manage",
        },
        activeFlowType: "generic_operational_support",
        reason: "reservation_management_execution_agenda_consumed",
      };
    }
  }

  if (existingAgenda?.kind === "table_management") {
    if (
      existingAgenda.step === "ready_to_prepare" &&
      (isOnTablesModule(args.uiContext) || isTablePageArrivalFollowUp(text))
    ) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: "ready_to_prepare",
          topic: "operations",
        },
        answer: buildTableManagementOnModuleReply(),
        activeFlowType: "generic_operational_support",
        reason: "table_management_module_arrival_consumed",
      };
    }

    if (isTableExecuteFollowUp(text)) {
      return {
        detected: true,
        agenda: {
          ...existingAgenda,
          step: "ready_to_prepare",
          topic: "operations",
        },
        answer: buildTableManagementExecutionReply(),
        action: {
          type: "navigate",
          target: "/admin/tables/advanced-page",
        },
        activeFlowType: "generic_operational_support",
        reason: "table_management_execution_agenda_consumed",
      };
    }
  }

  if (isStaffAddInitial(text)) {
    return {
      detected: true,
      agenda: {
        kind: "staff_add_member",
        step: "awaiting_open",
        topic: "staff",
      },
      answer: buildStaffAddOpenReply(),
      activeFlowType: "generic_operational_support",
      reason: "staff_add_member_initial_task_detected",
    };
  }

  if (isStaffPlanningInitial(text)) {
    const timeframe = timeframeFromMessage;
    const planningBasis =
      planningBasisBooked ? "booked" : planningBasisStandard ? "standard" : undefined;
    const serviceMoment = serviceMomentFromMessage;

    if (timeframe && planningBasis && serviceMoment) {
      return {
        detected: true,
        agenda: {
          kind: "staff_planning",
          step: "ready_to_prepare",
          topic: "staff",
          timeframe,
          planningBasis,
          serviceMoment,
          department: departmentFromMessage || undefined,
          timeRange: timeRangeFromMessage || undefined,
        },
        answer: buildStaffPlanningServiceMomentReply({
          timeframe,
          planningBasis,
          serviceMoment,
        }),
        activeFlowType: "staff_planning",
        reason: "staff_planning_compound_initial_task_detected",
      };
    }

    if (timeframe && planningBasis) {
      return {
        detected: true,
        agenda: {
          kind: "staff_planning",
          step: "awaiting_service_moment",
          topic: "staff",
          timeframe,
          planningBasis,
        },
        answer:
          planningBasis === "standard"
            ? buildStaffPlanningStandardBasisReply(timeframe)
            : buildStaffPlanningBasisReply(timeframe),
        activeFlowType: "staff_planning",
        reason: "staff_planning_compound_initial_missing_service_moment",
      };
    }

    return {
      detected: true,
      agenda: {
        kind: "staff_planning",
        step: "awaiting_time_scope",
        topic: "staff",
      },
      answer: buildStaffPlanningInitialReply(),
      activeFlowType: "staff_planning",
      reason: "staff_planning_initial_task_detected",
    };
  }

  if (isRestaurantSetupInitial(text)) {
    return {
      detected: true,
      agenda: {
        kind: "restaurant_setup",
        step: "awaiting_setup_scope",
        topic: "setup",
      },
      answer: buildRestaurantSetupInitialReply(),
      activeFlowType: "generic_operational_support",
      reason: "restaurant_setup_initial_task_detected",
    };
  }

  if (isReservationManagementInitial(text)) {
    const timeframe = timeframeFromMessage;
    const reservationFocus = readReservationManagementFocus(text) ?? undefined;
    const serviceMoment = serviceMomentFromMessage ?? undefined;

    return {
      detected: true,
      agenda: {
        kind: "reservation_management",
        step:
          timeframe || reservationFocus === "checkin" || reservationFocus === "customers"
            ? "ready_to_prepare"
            : "awaiting_time_scope",
        topic: "reservations",
        timeframe: timeframe ?? undefined,
        reservationFocus,
        serviceMoment: serviceMoment ?? undefined,
      },
      answer: timeframe
        ? buildReservationManagementTimeframeReply({
            timeframe,
            reservationFocus,
            serviceMoment,
          })
        : buildReservationManagementInitialReply(),
      activeFlowType: "generic_operational_support",
      reason: timeframe
        ? "reservation_management_compound_initial_task_detected"
        : "reservation_management_initial_task_detected",
    };
  }

  if (isTableManagementInitial(text)) {
    return {
      detected: true,
      agenda: {
        kind: "table_management",
        step: "ready_to_prepare",
        topic: "operations",
      },
      answer: buildTableManagementInitialReply(),
      activeFlowType: "generic_operational_support",
      reason: "table_management_initial_task_detected",
    };
  }

  return {
    detected: false,
    agenda: existingAgenda,
    answer: null,
    activeFlowType: args.activeFlow?.type || null,
    reason: existingAgenda ? "task_agenda_not_matched" : "no_task_agenda",
  };
}
