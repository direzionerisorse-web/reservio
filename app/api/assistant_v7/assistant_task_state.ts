import type { ActiveFlow, AssistantAction } from "./1_core";
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { TaskAgenda } from "./assistant_task_agenda";
import { extractSetupIdentityDraft } from "./assistant_setup_identity";
import {
  extractSetupAreasTablesDraft,
  extractSetupBookingRulesDraft,
  extractSetupTeamAccessDraft,
  isSetupShortAdvanceFollowUp,
  isSetupShortCorrectionFollowUp,
} from "./assistant_setup_blocks";
import { buildStaffPlanningNavigateTarget } from "./assistant_staff_schedule_target";
import { resolveTaskStateRuntimeAction } from "./assistant_task_state_runtime_action";

export type NoraTaskStateVersion = "v1";

export type NoraTaskDomain = "staff" | "setup" | "reservations" | "operations";

export type NoraTaskKind =
  | "staff_planning"
  | "restaurant_setup"
  | "staff_add_member"
  | "reservation_management"
  | "table_management"
  | "generic_operational";

export type NoraTaskEntityKind =
  | "schedule"
  | "restaurant"
  | "staff_member"
  | "reservation"
  | "area"
  | "table"
  | "slot";

export type NoraTaskQuestion = {
  key: string;
  question: string;
  required: boolean;
};

export type NoraTaskConstraint = {
  key: string;
  value: string;
  source?: "user" | "ui" | "system";
};

export type NoraTaskNextUsefulAction = {
  kind: "ask" | "prepare" | "navigate" | "hold";
  label: string;
  payload?: Record<string, unknown>;
};

export type NoraTaskAntiCollisionHints = {
  protectedDomains: string[];
  blockedInterpretations: string[];
  why: string[];
};

export type NoraTaskStateV1 = {
  version: NoraTaskStateVersion;
  taskKind: NoraTaskKind;
  domain: NoraTaskDomain;
  entityKind?: NoraTaskEntityKind;
  entityRef?: {
    restaurantId?: string;
    date?: string;
    timeframe?: "today" | "tomorrow" | "week";
    reservationFocus?: "reservations" | "calendar" | "checkin" | "customers";
    serviceMoment?: "lunch" | "dinner" | "full_day";
    department?: "kitchen" | "dining_room" | "bar" | "hosting";
  };
  currentStep: string;
  collectedFacts: Record<string, unknown>;
  pendingQuestions: NoraTaskQuestion[];
  constraints: NoraTaskConstraint[];
  nextUsefulAction: NoraTaskNextUsefulAction;
  antiCollisionHints: NoraTaskAntiCollisionHints;
  sourceContext: {
    origin: "task_agenda" | "ui_context" | "followup" | "orchestrator";
    ui?: Record<string, unknown>;
    lastUserMessage?: string;
  };
  updatedAt: string;
};

type NoraTaskEntityRef = NonNullable<NoraTaskStateV1["entityRef"]>;

function safeText(input: unknown, max = 160): string {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function normalizeUiContext(
  uiContext?: AssistantUiContext | null,
): Record<string, unknown> | undefined {
  if (!uiContext) return undefined;

  return {
    pathname: safeText(uiContext.pathname, 240) || undefined,
    pageKey: safeText(uiContext.pageKey, 120) || undefined,
    moduleKey: safeText(uiContext.moduleKey, 120) || undefined,
    source: safeText(uiContext.source, 60) || undefined,
    inputMode: safeText(uiContext.inputMode, 60) || undefined,
    docTitle: safeText(uiContext.doc?.title, 160) || undefined,
    docSection: safeText(uiContext.doc?.section, 160) || undefined,
  };
}

function safeRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === "object" && !Array.isArray(input)
    ? ({ ...(input as Record<string, unknown>) } as Record<string, unknown>)
    : {};
}

function noraPlannerDeptLabelFromId(input: unknown): string {
  const deptId = safeText(input, 160).toLowerCase();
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

function humanizeAssistantUiLabel(input: unknown): string {
  const raw = safeText(input, 160);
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
  if (normalized === "tables" || normalized === "tavoli") return "Tavoli";
  if (normalized === "floorplan" || normalized === "table_management") {
    return "Mappa tavoli";
  }
  if (normalized === "calendar" || normalized === "calendario") return "Calendario";
  if (normalized === "checkin") return "Check-in";
  if (normalized === "events") return "Eventi";
  if (normalized === "reservation_form") return "Scheda prenotazione";
  if (normalized === "staff_hub") return "Hub staff";
  if (normalized === "haccp") return "HACCP";
  if (normalized === "director") return "Director";
  if (normalized === "docs") return "Manuale operativo";
  if (normalized === "setup") return "Impostazioni iniziali";

  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function noraPlannerTargetDayLabel(input: unknown): string {
  const target = safeText(input, 240);
  const match = target.match(/\/admin\/staff\/day\/(\d{4}-\d{2}-\d{2})/i);
  if (!match?.[1]) return "";
  const [, year, month, day] = match[1].match(/^(\d{4})-(\d{2})-(\d{2})$/) || [];
  if (!year || !month || !day) return "";
  return `${day}/${month}`;
}

function noraPlannerCountLabel(count: number, singular: string, plural: string) {
  return count === 1 ? `1 ${singular}` : `${count} ${plural}`;
}

function isSupportedTaskKind(value: unknown): value is NoraTaskKind {
  const text = safeText(value, 80);
  return (
    text === "staff_planning" ||
    text === "restaurant_setup" ||
    text === "staff_add_member" ||
    text === "reservation_management" ||
    text === "table_management" ||
    text === "generic_operational"
  );
}

function isSupportedDomain(value: unknown): value is NoraTaskDomain {
  const text = safeText(value, 80);
  return (
    text === "staff" ||
    text === "setup" ||
    text === "reservations" ||
    text === "operations"
  );
}

function isSupportedEntityKind(value: unknown): value is NoraTaskEntityKind {
  const text = safeText(value, 80);
  return (
    text === "schedule" ||
    text === "restaurant" ||
    text === "staff_member" ||
    text === "reservation" ||
    text === "area" ||
    text === "table" ||
    text === "slot"
  );
}

function sanitizeQuestions(input: unknown): NoraTaskQuestion[] {
  if (!Array.isArray(input)) return [];

  return input
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const key = safeText((item as Record<string, unknown>).key, 80);
      const question = safeText((item as Record<string, unknown>).question, 240);
      if (!key || !question) return null;
      return {
        key,
        question,
        required: (item as Record<string, unknown>).required !== false,
      } satisfies NoraTaskQuestion;
    })
    .filter((item): item is NoraTaskQuestion => !!item);
}

function sanitizeConstraints(input: unknown): NoraTaskConstraint[] {
  if (!Array.isArray(input)) return [];

  const sanitized: NoraTaskConstraint[] = [];

  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const key = safeText((item as Record<string, unknown>).key, 80);
    const value = safeText((item as Record<string, unknown>).value, 240);
    const source = safeText((item as Record<string, unknown>).source, 20);
    if (!key || !value) continue;

    sanitized.push({
      key,
      value,
      source:
        source === "user" || source === "ui" || source === "system"
          ? (source as NoraTaskConstraint["source"])
          : undefined,
    });
  }

  return sanitized;
}

function sanitizeNextUsefulAction(
  input: unknown,
): NoraTaskNextUsefulAction | null {
  if (!input || typeof input !== "object") return null;
  const kind = safeText((input as Record<string, unknown>).kind, 40);
  const label = safeText((input as Record<string, unknown>).label, 240);
  if (
    !["ask", "prepare", "navigate", "hold"].includes(kind) ||
    !label
  ) {
    return null;
  }

  return {
    kind: kind as NoraTaskNextUsefulAction["kind"],
    label,
    payload: safeRecord((input as Record<string, unknown>).payload),
  };
}

function sanitizeAntiCollisionHints(
  input: unknown,
): NoraTaskAntiCollisionHints {
  const raw =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};

  const toTextArray = (value: unknown, maxPerItem = 120) =>
    Array.isArray(value)
      ? value
          .map((item) => safeText(item, maxPerItem))
          .filter(Boolean)
          .slice(0, 12)
      : [];

  return {
    protectedDomains: toTextArray(raw.protectedDomains, 80),
    blockedInterpretations: toTextArray(raw.blockedInterpretations, 120),
    why: toTextArray(raw.why, 200),
  };
}

export function readTaskState(activeFlow?: ActiveFlow | null): NoraTaskStateV1 | null {
  const raw = activeFlow?.data?.taskState;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const version = safeText((raw as Record<string, unknown>).version, 20);
  const taskKind = safeText((raw as Record<string, unknown>).taskKind, 80);
  const domain = safeText((raw as Record<string, unknown>).domain, 80);
  const entityKind = safeText((raw as Record<string, unknown>).entityKind, 80);
  const currentStep = safeText((raw as Record<string, unknown>).currentStep, 120);

  if (
    version !== "v1" ||
    !isSupportedTaskKind(taskKind) ||
    !isSupportedDomain(domain) ||
    !currentStep
  ) {
    return null;
  }

  const entityRefRaw = safeRecord((raw as Record<string, unknown>).entityRef);
  const sourceContextRaw = safeRecord((raw as Record<string, unknown>).sourceContext);

  return {
    version: "v1",
    taskKind,
    domain,
    entityKind: isSupportedEntityKind(entityKind) ? entityKind : undefined,
    entityRef: {
      restaurantId: safeText(entityRefRaw.restaurantId, 120) || undefined,
      date: safeText(entityRefRaw.date, 40) || undefined,
      timeframe:
        entityRefRaw.timeframe === "today" ||
        entityRefRaw.timeframe === "tomorrow" ||
        entityRefRaw.timeframe === "week"
          ? (entityRefRaw.timeframe as NoraTaskEntityRef["timeframe"])
          : undefined,
      serviceMoment:
        entityRefRaw.serviceMoment === "lunch" ||
        entityRefRaw.serviceMoment === "dinner" ||
        entityRefRaw.serviceMoment === "full_day"
          ? (entityRefRaw.serviceMoment as NoraTaskEntityRef["serviceMoment"])
          : undefined,
      department:
        entityRefRaw.department === "kitchen" ||
        entityRefRaw.department === "dining_room" ||
        entityRefRaw.department === "bar" ||
        entityRefRaw.department === "hosting"
          ? (entityRefRaw.department as NoraTaskEntityRef["department"])
          : undefined,
    },
    currentStep,
    collectedFacts: safeRecord((raw as Record<string, unknown>).collectedFacts),
    pendingQuestions: sanitizeQuestions((raw as Record<string, unknown>).pendingQuestions),
    constraints: sanitizeConstraints((raw as Record<string, unknown>).constraints),
    nextUsefulAction:
      sanitizeNextUsefulAction((raw as Record<string, unknown>).nextUsefulAction) || {
        kind: "hold",
        label: "Mantieni il filo aperto senza cambiare argomento.",
        payload: {},
      },
    antiCollisionHints: sanitizeAntiCollisionHints(
      (raw as Record<string, unknown>).antiCollisionHints,
    ),
    sourceContext: {
      origin:
        sourceContextRaw.origin === "task_agenda" ||
        sourceContextRaw.origin === "ui_context" ||
        sourceContextRaw.origin === "followup" ||
        sourceContextRaw.origin === "orchestrator"
          ? (sourceContextRaw.origin as NoraTaskStateV1["sourceContext"]["origin"])
          : "orchestrator",
      ui: safeRecord(sourceContextRaw.ui),
      lastUserMessage: safeText(sourceContextRaw.lastUserMessage, 320) || undefined,
    },
    updatedAt:
      safeText((raw as Record<string, unknown>).updatedAt, 80) ||
      new Date().toISOString(),
  };
}

function buildPendingQuestionsFromAgenda(
  agenda: TaskAgenda,
  collectedFacts?: Record<string, unknown>,
): NoraTaskQuestion[] {
  const setupAreasTablesDraft =
    collectedFacts?.setupAreasTablesDraft &&
    typeof collectedFacts.setupAreasTablesDraft === "object" &&
    !Array.isArray(collectedFacts.setupAreasTablesDraft)
      ? (collectedFacts.setupAreasTablesDraft as Record<string, unknown>)
      : null;
  const setupBookingRulesDraft =
    collectedFacts?.setupBookingRulesDraft &&
    typeof collectedFacts.setupBookingRulesDraft === "object" &&
    !Array.isArray(collectedFacts.setupBookingRulesDraft)
      ? (collectedFacts.setupBookingRulesDraft as Record<string, unknown>)
      : null;
  const setupTeamAccessDraft =
    collectedFacts?.setupTeamAccessDraft &&
    typeof collectedFacts.setupTeamAccessDraft === "object" &&
    !Array.isArray(collectedFacts.setupTeamAccessDraft)
      ? (collectedFacts.setupTeamAccessDraft as Record<string, unknown>)
      : null;
  if (agenda.kind === "staff_planning") {
    const questions: NoraTaskQuestion[] = [];

    if (!agenda.timeframe) {
      questions.push({
        key: "timeframe",
        question: "Per quale giorno o periodo vuoi preparare i turni?",
        required: true,
      });
    }

    if (!agenda.planningBasis) {
      questions.push({
        key: "planning_basis",
        question: "Vuoi costruire la copertura sui prenotati o su base standard?",
        required: true,
      });
    }

    if (!agenda.serviceMoment) {
      questions.push({
        key: "service_moment",
        question: "Parliamo di pranzo, cena o giornata intera?",
        required: true,
      });
    }

    if (!agenda.department && agenda.step === "ready_to_prepare") {
      questions.push({
        key: "department_optional",
        question: "Vuoi ragionare su un reparto specifico o su tutta la squadra?",
        required: false,
      });
    }

    return questions;
  }

  if (agenda.kind === "restaurant_setup") {
    if (agenda.step === "awaiting_setup_scope") {
      return [
        {
          key: "setup_scope",
          question:
            "Da dove vuoi partire: anagrafica locale, sale e tavoli, orari e prenotazioni oppure team e accessi?",
          required: true,
        },
      ];
    }

    if (agenda.step === "awaiting_setup_identity") {
      const setupIdentityDraft =
        collectedFacts?.setupIdentityDraft &&
        typeof collectedFacts.setupIdentityDraft === "object" &&
        !Array.isArray(collectedFacts.setupIdentityDraft)
          ? (collectedFacts.setupIdentityDraft as Record<string, unknown>)
          : null;
      const displayName = String(setupIdentityDraft?.displayName || "").trim();
      const phone = String(setupIdentityDraft?.phone || "").trim();
      const email = String(setupIdentityDraft?.email || "").trim();
      const address = String(setupIdentityDraft?.address || "").trim();
      const hasContact = !!(phone || email);

      if (displayName && hasContact && !address) {
        return [
          {
            key: "setup_identity",
            question: "Mi manca solo l'indirizzo completo da esporre.",
            required: true,
          },
        ];
      }

      if (!displayName && hasContact && address) {
        return [
          {
            key: "setup_identity",
            question: "Mi manca il nome visibile del locale.",
            required: true,
          },
        ];
      }

      if (displayName && !hasContact && address) {
        return [
          {
            key: "setup_identity",
            question: "Mi manca almeno un contatto operativo tra telefono ed email.",
            required: true,
          },
        ];
      }

      if (displayName && !hasContact && !address) {
        return [
          {
            key: "setup_identity",
            question: "Mi manca almeno un contatto operativo tra telefono ed email e l'indirizzo completo.",
            required: true,
          },
        ];
      }

      if (!displayName && hasContact && !address) {
        return [
          {
            key: "setup_identity",
            question: "Mi mancano il nome visibile del locale e l'indirizzo completo.",
            required: true,
          },
        ];
      }

      if (!displayName && !hasContact && address) {
        return [
          {
            key: "setup_identity",
            question: "Mi mancano il nome visibile del locale e almeno un contatto operativo.",
            required: true,
          },
        ];
      }

      return [
        {
          key: "setup_identity",
          question:
            "Mi servono nome visibile del locale, contatti operativi e indirizzo completo.",
          required: true,
        },
      ];
    }

    if (agenda.step === "awaiting_setup_areas_tables") {
      const areaNames = Array.isArray(setupAreasTablesDraft?.areaNames)
        ? setupAreasTablesDraft?.areaNames
        : [];
      const numberingMode = String(setupAreasTablesDraft?.numberingMode || "").trim();
      if (areaNames.length && !numberingMode) {
        return [
          {
            key: "setup_areas_tables",
            question:
              "Mi manca solo capire se la numerazione tavoli esiste gia oppure la impostiamo da zero.",
            required: true,
          },
        ];
      }

      if (!areaNames.length && numberingMode) {
        return [
          {
            key: "setup_areas_tables",
            question: "Mi mancano solo i nomi delle aree da tenere separate.",
            required: true,
          },
        ];
      }

      return [
        {
          key: "setup_areas_tables",
          question:
            "Quante aree vuoi tenere separate, come le chiami e la numerazione tavoli esiste gia oppure la impostiamo da zero?",
          required: true,
        },
      ];
    }

    if (agenda.step === "awaiting_setup_booking_rules") {
      const lunchHours = String(setupBookingRulesDraft?.lunchHours || "").trim();
      const dinnerHours = String(setupBookingRulesDraft?.dinnerHours || "").trim();
      const slotMinutes =
        typeof setupBookingRulesDraft?.slotMinutes === "number"
          ? setupBookingRulesDraft.slotMinutes
          : 0;
      if ((lunchHours || dinnerHours) && !slotMinutes) {
        return [
          {
            key: "setup_booking_rules",
            question: "Mi manca solo ogni quanto vuoi aprire gli slot prenotabili.",
            required: true,
          },
        ];
      }

      if (!(lunchHours || dinnerHours) && slotMinutes) {
        return [
          {
            key: "setup_booking_rules",
            question: "Mi mancano solo gli orari veri di pranzo, cena o entrambi.",
            required: true,
          },
        ];
      }

      return [
        {
          key: "setup_booking_rules",
          question:
            "Quali orari veri vuoi aprire alle prenotazioni, con quali slot, e ci sono regole base su durata tavolo, capienza, chiusure o blocchi?",
          required: true,
        },
      ];
    }

    if (agenda.step === "awaiting_setup_team_access") {
      const roles = Array.isArray(setupTeamAccessDraft?.roles)
        ? setupTeamAccessDraft.roles
        : [];
      const inviteChannels = Array.isArray(setupTeamAccessDraft?.inviteChannels)
        ? setupTeamAccessDraft.inviteChannels
        : [];
      if (roles.length && !inviteChannels.length) {
        return [
          {
            key: "setup_team_access",
            question: "Mi manca solo come vuoi invitarli: mail, telefono o WhatsApp.",
            required: true,
          },
        ];
      }

      if (!roles.length && inviteChannels.length) {
        return [
          {
            key: "setup_team_access",
            question: "Mi mancano solo i ruoli che devono usare WePAX.",
            required: true,
          },
        ];
      }

      return [
        {
          key: "setup_team_access",
          question:
            "Chi deve poter entrare in WePAX, con quale ruolo, e quali contatti usi per invitarlo? Qui parliamo delle persone che usano WePAX, non dello staff del turno.",
          required: true,
        },
      ];
    }

    const setupScope =
      typeof collectedFacts?.setupScope === "string" ? collectedFacts.setupScope : "";

    const nextBlockQuestion =
      setupScope === "identity"
        ? "Adesso chiudiamo sale e tavoli oppure orari e prenotazioni? Se vuoi, partiamo dalla mappa sala."
        : setupScope === "areas_tables"
          ? "Adesso chiudiamo orari e prenotazioni oppure team e accessi? Se vuoi, partiamo dagli slot prenotabili."
          : setupScope === "booking_rules"
            ? "Adesso chiudiamo team e accessi oppure sale e tavoli? Se vuoi, partiamo da chi deve entrare in WePAX."
            : setupScope === "team_access"
              ? "Adesso chiudiamo orari e prenotazioni oppure sale e tavoli? Se vuoi, partiamo dagli slot prenotabili."
              : "Quale blocco vuoi chiudere adesso: anagrafica locale, sale e tavoli, orari e prenotazioni oppure team e accessi?";

    return [
      {
        key: "setup_next_block",
        question: nextBlockQuestion,
        required: true,
      },
    ];
  }

  if (agenda.kind === "reservation_management") {
    const focusLabel =
      agenda.reservationFocus === "calendar"
        ? "il calendario"
        : agenda.reservationFocus === "checkin"
          ? "il check-in"
          : agenda.reservationFocus === "customers"
            ? "i clienti"
            : "le prenotazioni";

    if (
      !agenda.timeframe &&
      agenda.reservationFocus !== "checkin" &&
      agenda.reservationFocus !== "customers"
    ) {
      return [
        {
          key: "timeframe",
          question: `Per quale giorno o periodo vuoi guardare ${focusLabel}: oggi, domani oppure settimana?`,
          required: true,
        },
      ];
    }

    return [];
  }

  if (agenda.kind === "table_management") {
    return [];
  }

  if (agenda.kind === "staff_add_member") {
    return [
      {
        key: "staff_add_progress",
        question: "A che punto sei nel flusso di inserimento del membro staff?",
        required: true,
      },
    ];
  }

  return [];
}

function buildConstraintsFromAgenda(
  agenda: TaskAgenda,
  uiContext?: AssistantUiContext | null,
): NoraTaskConstraint[] {
  const constraints: NoraTaskConstraint[] = [];

  if (agenda.kind === "staff_planning") {
    constraints.push({
      key: "stay_in_domain",
      value: "Mantieni il focus su turni e copertura staff.",
      source: "system",
    });
  }

  if (agenda.kind === "reservation_management") {
    constraints.push({
      key: "stay_in_domain",
      value: "Mantieni il focus su prenotazioni operative e calendario.",
      source: "system",
    });

    if (agenda.reservationFocus) {
      constraints.push({
        key: "reservation_focus",
        value: agenda.reservationFocus,
        source: "system",
      });
    }
  }

  if (agenda.kind === "table_management") {
    constraints.push({
      key: "stay_in_domain",
      value: "Mantieni il focus su tavoli, mappa sala e assetto operativo della sala.",
      source: "system",
    });
  }

  if (uiContext?.moduleKey) {
    constraints.push({
      key: "ui_module",
      value: safeText(uiContext.moduleKey, 80),
      source: "ui",
    });
  }

  if (uiContext?.pathname) {
    constraints.push({
      key: "ui_pathname",
      value: safeText(uiContext.pathname, 200),
      source: "ui",
    });
  }

  return constraints;
}

function buildNextUsefulActionFromAgenda(
  agenda: TaskAgenda,
  pendingQuestions: NoraTaskQuestion[],
  collectedFacts?: Record<string, unknown>,
): NoraTaskNextUsefulAction {
  if (pendingQuestions.length > 0) {
    return {
      kind: "ask",
      label: pendingQuestions[0].question,
      payload: {
        questionKey: pendingQuestions[0].key,
      },
    };
  }

  if (agenda.kind === "staff_planning" && agenda.step === "ready_to_prepare") {
    return {
      kind: "navigate",
      label: "Porta l'utente nella schermata turni e prepara la base del turno.",
      payload: {
        target: buildStaffPlanningNavigateTarget(agenda.timeframe),
      },
    };
  }

  if (agenda.kind === "restaurant_setup") {
    if (pendingQuestions.length > 0) {
      return {
        kind: "ask",
        label: pendingQuestions[0].question,
        payload: {
          questionKey: pendingQuestions[0].key,
        },
      };
    }

    const setupScope =
      agenda.step === "awaiting_setup_identity"
          ? "identity"
        : agenda.step === "awaiting_setup_areas_tables"
          ? "areas_tables"
          : agenda.step === "awaiting_setup_booking_rules"
            ? "booking_rules"
            : agenda.step === "awaiting_setup_team_access"
              ? "team_access"
            : typeof collectedFacts?.setupScope === "string"
              ? collectedFacts.setupScope
              : null;

    return {
      kind: "prepare",
      label:
        setupScope === "identity"
          ? "Chiudi l'anagrafica e passa subito a sale e tavoli, cosi la sala ha una base pronta da usare. In alternativa passa agli orari prenotabili."
          : setupScope === "areas_tables"
            ? "Chiudi sale e tavoli e passa agli orari prenotabili, cosi il calendario apre su una base pulita. Se serve, chiudi anche team e accessi."
            : setupScope === "booking_rules"
            ? "Chiudi orari e prenotazioni e passa a team e accessi oppure sale e tavoli, cosi il locale e pronto sia per lavorare sia per far entrare le persone giuste nel sistema."
            : setupScope === "team_access"
              ? "Chiudi team e accessi e passa a orari e prenotazioni oppure sale e tavoli. Qui stai decidendo chi puo usare WePAX, non lo staff operativo del turno."
              : "Chiudi bene questo pezzo di setup e porta il locale al passo utile dopo.",
      payload: {
        domain: "restaurant_setup",
        setupScope: setupScope || undefined,
      },
    };
  }

  if (agenda.kind === "reservation_management" && agenda.step === "ready_to_prepare") {
    const target =
      agenda.reservationFocus === "calendar"
        ? "/admin/calendar"
        : agenda.reservationFocus === "checkin"
          ? "/admin/checkin"
          : agenda.reservationFocus === "customers"
            ? "/admin/customers"
            : "/admin/reservations/manage";

    return {
      kind: "navigate",
      label: "Porta l'utente nel punto giusto del fronte clienti e tieni aperto il blocco operativo.",
      payload: {
        target,
      },
    };
  }

  if (agenda.kind === "table_management" && agenda.step === "ready_to_prepare") {
    return {
      kind: "navigate",
      label: "Porta l'utente nella mappa tavoli e tieni il focus sulla sala.",
      payload: {
        target: "/admin/tables/advanced-page",
      },
    };
  }

  return {
    kind: "hold",
    label: "Mantieni il filo aperto senza cambiare argomento operativo.",
    payload: {},
  };
}

function buildAntiCollisionHints(taskKind: NoraTaskKind): NoraTaskAntiCollisionHints {
  if (taskKind === "staff_planning") {
    return {
      protectedDomains: ["staff_planning"],
      blockedInterpretations: [
        "docs_lookup",
        "manual_capability_answer",
        "generic_booking_flow",
        "meta_capability_detour",
      ],
      why: [
        "Il filo aperto richiede continuita operativa sui turni.",
        "Un follow-up breve coerente non deve deviare su docs o prenotazioni.",
      ],
    };
  }

  if (taskKind === "restaurant_setup") {
    return {
      protectedDomains: ["restaurant_setup"],
      blockedInterpretations: ["docs_lookup", "generic_booking_flow"],
      why: ["Il filo aperto riguarda la base del locale da rendere operativa."],
    };
  }

  if (taskKind === "reservation_management") {
    return {
      protectedDomains: ["reservation_management"],
      blockedInterpretations: ["docs_lookup", "generic_booking_flow", "meta_capability_detour"],
      why: ["Il filo aperto riguarda il controllo operativo delle prenotazioni."],
    };
  }

  if (taskKind === "table_management") {
    return {
      protectedDomains: ["table_management"],
      blockedInterpretations: ["docs_lookup", "generic_booking_flow", "generic_setup_flow"],
      why: ["Il filo aperto riguarda tavoli, sala e piantina operativa."],
    };
  }

  return {
    protectedDomains: [taskKind],
    blockedInterpretations: [],
    why: [],
  };
}

export function inferAgendaFromTaskState(
  taskState?: NoraTaskStateV1 | null,
): TaskAgenda | null {
  if (!taskState) return null;

  if (
    taskState.taskKind === "staff_planning" &&
    taskState.domain === "staff"
  ) {
    const entityRef = taskState.entityRef ?? {};

    return {
      kind: "staff_planning",
      step: (safeText(taskState.currentStep, 120) as TaskAgenda["step"]) || "awaiting_time_scope",
      topic: "staff",
      timeframe:
        entityRef.timeframe === "today" ||
        entityRef.timeframe === "tomorrow" ||
        entityRef.timeframe === "week"
          ? entityRef.timeframe
          : undefined,
      planningBasis:
        taskState.collectedFacts.planningBasis === "booked" ||
        taskState.collectedFacts.planningBasis === "standard"
          ? (taskState.collectedFacts.planningBasis as TaskAgenda["planningBasis"])
          : undefined,
      serviceMoment:
        entityRef.serviceMoment === "lunch" ||
        entityRef.serviceMoment === "dinner" ||
        entityRef.serviceMoment === "full_day"
          ? entityRef.serviceMoment
          : undefined,
      department:
        entityRef.department === "kitchen" ||
        entityRef.department === "dining_room" ||
        entityRef.department === "bar" ||
        entityRef.department === "hosting"
          ? entityRef.department
          : undefined,
      timeRange:
        typeof taskState.collectedFacts.timeRange === "string"
          ? taskState.collectedFacts.timeRange
          : undefined,
    };
  }

  if (
    taskState.taskKind === "restaurant_setup" &&
    taskState.domain === "setup"
  ) {
    if (taskState.currentStep === "ready_to_configure_setup") {
      return {
        kind: "restaurant_setup",
        step: "ready_to_configure_setup",
        topic: "setup",
      };
    }

    const setupScope =
      typeof taskState.collectedFacts.setupScope === "string"
        ? taskState.collectedFacts.setupScope
        : null;

    return {
      kind: "restaurant_setup",
      step:
        setupScope === "identity"
          ? "awaiting_setup_identity"
          : setupScope === "areas_tables"
            ? "awaiting_setup_areas_tables"
            : setupScope === "booking_rules"
              ? "awaiting_setup_booking_rules"
              : setupScope === "team_access"
                ? "awaiting_setup_team_access"
              : (safeText(taskState.currentStep, 120) as TaskAgenda["step"]) ||
                "awaiting_setup_scope",
      topic: "setup",
    };
  }

  if (
    taskState.taskKind === "reservation_management" &&
    taskState.domain === "reservations"
  ) {
    const entityRef = taskState.entityRef ?? {};

    return {
      kind: "reservation_management",
      step: (safeText(taskState.currentStep, 120) as TaskAgenda["step"]) || "awaiting_time_scope",
      topic: "reservations",
      timeframe:
        entityRef.timeframe === "today" ||
        entityRef.timeframe === "tomorrow" ||
        entityRef.timeframe === "week"
          ? entityRef.timeframe
          : undefined,
      reservationFocus:
        entityRef.reservationFocus === "reservations" ||
        entityRef.reservationFocus === "calendar" ||
        entityRef.reservationFocus === "checkin" ||
        entityRef.reservationFocus === "customers"
          ? entityRef.reservationFocus
          : undefined,
      serviceMoment:
        entityRef.serviceMoment === "lunch" ||
        entityRef.serviceMoment === "dinner" ||
        entityRef.serviceMoment === "full_day"
          ? entityRef.serviceMoment
          : undefined,
    };
  }

  if (
    taskState.taskKind === "table_management" &&
    taskState.domain === "operations"
  ) {
    return {
      kind: "table_management",
      step: (safeText(taskState.currentStep, 120) as TaskAgenda["step"]) || "ready_to_prepare",
      topic: "operations",
    };
  }

  if (
    taskState.taskKind === "staff_add_member" &&
    taskState.domain === "staff"
  ) {
    return {
      kind: "staff_add_member",
      step: (safeText(taskState.currentStep, 120) as TaskAgenda["step"]) || "awaiting_open",
      topic: "staff",
    };
  }

  return null;
}

export function buildTaskStateFromAgenda(args: {
  agenda: TaskAgenda;
  activeFlowType?: string | null;
  existingTaskState?: NoraTaskStateV1 | null;
  uiContext?: AssistantUiContext | null;
  userMessage?: string | null;
  restaurantId?: string | null;
  sourceOrigin?: NoraTaskStateV1["sourceContext"]["origin"];
}): NoraTaskStateV1 {
  const agenda = args.agenda;
  const existingFacts = safeRecord(args.existingTaskState?.collectedFacts);
  const currentMessage = safeText(args.userMessage, 320);
  const collectedFacts: Record<string, unknown> = {
    ...existingFacts,
    agendaKind: agenda.kind,
    topic: agenda.topic,
    timeframe: agenda.timeframe,
    reservationFocus: agenda.reservationFocus,
    planningBasis: agenda.planningBasis,
    serviceMoment: agenda.serviceMoment,
    department: agenda.department,
    timeRange: agenda.timeRange,
    setupScope:
      agenda.kind === "restaurant_setup"
        ? agenda.step === "awaiting_setup_identity"
          ? "identity"
          : agenda.step === "awaiting_setup_areas_tables"
            ? "areas_tables"
            : agenda.step === "awaiting_setup_booking_rules"
              ? "booking_rules"
              : agenda.step === "awaiting_setup_team_access"
                ? "team_access"
              : existingFacts.setupScope
        : existingFacts.setupScope,
    setupIdentityDraft:
      agenda.kind === "restaurant_setup" &&
      currentMessage &&
      (agenda.step === "awaiting_setup_identity" ||
        existingFacts.setupScope === "identity")
        ? extractSetupIdentityDraft(
            currentMessage,
            existingFacts.setupIdentityDraft &&
              typeof existingFacts.setupIdentityDraft === "object" &&
              !Array.isArray(existingFacts.setupIdentityDraft)
              ? (existingFacts.setupIdentityDraft as Record<string, unknown>)
              : null,
          )
        : existingFacts.setupIdentityDraft,
    setupAreasTablesDraft:
      agenda.kind === "restaurant_setup" &&
      currentMessage &&
      (agenda.step === "awaiting_setup_areas_tables" ||
        existingFacts.setupScope === "areas_tables")
        ? extractSetupAreasTablesDraft(
            currentMessage,
            existingFacts.setupAreasTablesDraft &&
              typeof existingFacts.setupAreasTablesDraft === "object" &&
              !Array.isArray(existingFacts.setupAreasTablesDraft)
              ? (existingFacts.setupAreasTablesDraft as Record<string, unknown>)
              : null,
          )
        : existingFacts.setupAreasTablesDraft,
    setupBookingRulesDraft:
      agenda.kind === "restaurant_setup" &&
      currentMessage &&
      (agenda.step === "awaiting_setup_booking_rules" ||
        existingFacts.setupScope === "booking_rules")
        ? extractSetupBookingRulesDraft(
            currentMessage,
            existingFacts.setupBookingRulesDraft &&
              typeof existingFacts.setupBookingRulesDraft === "object" &&
              !Array.isArray(existingFacts.setupBookingRulesDraft)
              ? (existingFacts.setupBookingRulesDraft as Record<string, unknown>)
              : null,
          )
        : existingFacts.setupBookingRulesDraft,
    setupTeamAccessDraft:
      agenda.kind === "restaurant_setup" &&
      currentMessage &&
      (agenda.step === "awaiting_setup_team_access" ||
        existingFacts.setupScope === "team_access")
        ? extractSetupTeamAccessDraft(
            currentMessage,
            existingFacts.setupTeamAccessDraft &&
              typeof existingFacts.setupTeamAccessDraft === "object" &&
              !Array.isArray(existingFacts.setupTeamAccessDraft)
              ? (existingFacts.setupTeamAccessDraft as Record<string, unknown>)
              : null,
          )
        : existingFacts.setupTeamAccessDraft,
    activeFlowType: safeText(args.activeFlowType, 80) || undefined,
  };
  const pendingQuestions = buildPendingQuestionsFromAgenda(agenda, collectedFacts);

  const taskKind: NoraTaskKind =
    agenda.kind === "staff_planning"
      ? "staff_planning"
      : agenda.kind === "restaurant_setup"
        ? "restaurant_setup"
        : agenda.kind === "reservation_management"
          ? "reservation_management"
        : agenda.kind === "table_management"
          ? "table_management"
        : agenda.kind === "staff_add_member"
          ? "staff_add_member"
          : "generic_operational";

  const domain: NoraTaskDomain =
    agenda.kind === "staff_planning" || agenda.kind === "staff_add_member"
      ? "staff"
      : agenda.kind === "restaurant_setup"
        ? "setup"
        : agenda.kind === "reservation_management"
          ? "reservations"
        : agenda.kind === "table_management"
          ? "operations"
        : "operations";

  const entityKind: NoraTaskEntityKind | undefined =
    agenda.kind === "staff_planning"
      ? "schedule"
      : agenda.kind === "restaurant_setup"
        ? "restaurant"
        : agenda.kind === "reservation_management"
          ? "reservation"
        : agenda.kind === "table_management"
          ? "table"
        : agenda.kind === "staff_add_member"
          ? "staff_member"
          : undefined;

  const constraints = buildConstraintsFromAgenda(agenda, args.uiContext);
  const nextUsefulAction = buildNextUsefulActionFromAgenda(
    agenda,
    pendingQuestions,
    collectedFacts,
  );

  return {
    version: "v1",
    taskKind,
    domain,
    entityKind,
    entityRef: {
      restaurantId: safeText(args.restaurantId, 120) || undefined,
      timeframe: agenda.timeframe,
      reservationFocus: agenda.reservationFocus,
      serviceMoment: agenda.serviceMoment,
      department: agenda.department,
    },
    currentStep: agenda.step,
    collectedFacts,
    pendingQuestions,
    constraints,
    nextUsefulAction,
    antiCollisionHints: buildAntiCollisionHints(taskKind),
    sourceContext: {
      origin: args.sourceOrigin || "task_agenda",
      ui: normalizeUiContext(args.uiContext),
      lastUserMessage: safeText(args.userMessage, 320) || undefined,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function buildTaskStateFlowData(args: {
  existingData?: Record<string, unknown> | null;
  agenda: TaskAgenda;
  taskState?: NoraTaskStateV1 | null;
}): Record<string, unknown> {
  const existingData =
    args.existingData && typeof args.existingData === "object" ? args.existingData : {};

  return {
    ...existingData,
    taskAgenda: args.agenda,
    taskState: args.taskState || undefined,
  };
}

function normalizeTaskStateText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function isShortTaskFollowUp(text: string): boolean {
  if (!text) return false;
  const tokens = text.split(" ").filter(Boolean);
  return text.length <= 48 || tokens.length <= 8;
}

function isStaffPlanningCoherentFollowUp(text: string): boolean {
  if (!text) return false;

  return (
    /\b(turni|turno|staff|squadra|copertura|coperti|prenotat|standard|pranzo|cena|servizio|reparto|sala|cucina|bar|accoglienza|hosting|ruoli|persone|oggi|domani|settimana)\b/.test(
      text,
    ) ||
    /\b(ok|vai|procedi|falli|preparali|impostali|tutti|tutte|solo|anzi|no)\b/.test(
      text,
    ) ||
    /\b\d{1,2}\s*-\s*\d{1,2}\b/.test(text) ||
    /\bdalle?\s+\d{1,2}(?::\d{2})?\s+(?:alle?|a)\s+\d{1,2}(?::\d{2})?\b/.test(
      text,
    )
  );
}

function isRestaurantSetupCoherentFollowUp(text: string): boolean {
  if (!text) return false;

  return (
    /\b(setup|configur|impost|ristorante|locale|sala|sale|tavoli|mappa|pianta|numerazione|orari|prenotazioni|calendario|chiusur|slot|durata|turni|anagrafica|contatti|indirizzo)\b/.test(
      text,
    ) ||
    isSetupShortAdvanceFollowUp(text) ||
    isSetupShortCorrectionFollowUp(text)
  );
}

function isReservationManagementCoherentFollowUp(text: string): boolean {
  if (!text) return false;

  return (
    /\b(prenotaz|booking|calendario|agenda|oggi|domani|settimana|pranzo|cena|servizio|coperti|pax|slot|sala|checkin|check-in|tavoli|cliente|clienti)\b/.test(
      text,
    ) ||
    /\b(ok|vai|procedi|continua|passiamo|solo|anzi|no|apri|guarda|guardiamo)\b/.test(
      text,
    )
  );
}

function isTableManagementCoherentFollowUp(text: string): boolean {
  if (!text) return false;

  return (
    /\b(tavol|piantina|mappa|sala|sale|dehors|veranda|posti|coperti|assetto)\b/.test(
      text,
    ) ||
    /\b(ok|vai|procedi|continua|passiamo|anzi|no|apri|guarda|guardiamo)\b/.test(
      text,
    )
  );
}

function isReservationCrudIntent(parsed?: ParsedIntent | null): boolean {
  const parsedType = safeText(parsed?.type, 80).toLowerCase();
  return (
    parsedType === "create_reservation" ||
    parsedType === "modify_reservation" ||
    parsedType === "cancel_reservation" ||
    parsedType === "confirm_reservation_update" ||
    parsedType === "confirm_reservation_cancel" ||
    parsedType === "select_reservation_to_modify" ||
    parsedType === "select_reservation_to_cancel" ||
    parsedType === "confirm_duplicate_reservation_create"
  );
}

function isExplicitDomainSwitch(text: string, parsed?: ParsedIntent | null): boolean {
  const parsedType = safeText(parsed?.type, 80).toLowerCase();

  if (
    parsedType.includes("reservation") ||
    parsedType === "create_reservation" ||
    parsedType === "modify_reservation" ||
    parsedType === "cancel_reservation" ||
    parsedType === "check_status" ||
    parsedType === "check_today_status" ||
    parsedType === "smalltalk" ||
    parsedType === "help"
  ) {
    return true;
  }

  return (
    /\b(prenotazione|prenotazioni|tavoli|evento|eventi|briefing|debrief|ordini|manuale|docs|documentazione)\b/.test(
      text,
    ) ||
    /\b(chi sei|cosa sai fare|come puoi aiutarmi|stai imparando)\b/.test(text)
  );
}

function buildStaffPlanningStateSummary(taskState: NoraTaskStateV1): string {
  const facts = taskState.collectedFacts;
  const pieces: string[] = [];

  if (
    facts.timeframe === "today" ||
    facts.timeframe === "tomorrow" ||
    facts.timeframe === "week"
  ) {
    pieces.push(
      facts.timeframe === "today"
        ? "oggi"
        : facts.timeframe === "tomorrow"
          ? "domani"
          : "settimana",
    );
  }

  if (facts.serviceMoment === "lunch") {
    pieces.push("pranzo");
  } else if (facts.serviceMoment === "dinner") {
    pieces.push("cena");
  } else if (facts.serviceMoment === "full_day") {
    pieces.push("giornata intera");
  }

  if (facts.planningBasis === "booked") {
    pieces.push("base prenotati");
  } else if (facts.planningBasis === "standard") {
    pieces.push("base standard");
  }

  if (typeof facts.department === "string" && facts.department.trim()) {
    pieces.push(`reparto ${facts.department.trim()}`);
  }

  if (typeof facts.timeRange === "string" && facts.timeRange.trim()) {
    pieces.push(`fascia ${facts.timeRange.trim()}`);
  }

  return pieces.join(", ");
}

function buildStaffPlanningLiveDemandLine(taskState: NoraTaskStateV1): string {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;

  if (!liveDemand) return "";

  const busiestSlots = Array.isArray(liveDemand.busiestSlots)
    ? (liveDemand.busiestSlots as Array<Record<string, unknown>>)
    : [];
  const topSlot = busiestSlots[0] || null;
  const topTime =
    topSlot && typeof topSlot.time === "string" ? topSlot.time.trim() : "";
  const topGuests =
    topSlot && typeof topSlot.guests === "number" ? topSlot.guests : null;
  const pressure =
    typeof liveDemand.pressure === "string" ? liveDemand.pressure.trim() : "";
  const basis = typeof liveDemand.basis === "string" ? liveDemand.basis.trim() : "";

  if (basis === "today_bookings" && topTime && typeof topGuests === "number") {
    return `Dai prenotati reali di oggi il picco piu forte e alle ${topTime} con ${topGuests} ospiti${pressure ? `, pressione ${pressure}` : ""}.`;
  }

  const recommendation =
    typeof liveDemand.recommendation === "string"
      ? liveDemand.recommendation.trim()
      : "";
  const proposedCoverage =
    liveDemand.proposedCoverage &&
    typeof liveDemand.proposedCoverage === "object"
      ? (liveDemand.proposedCoverage as Record<string, unknown>)
      : null;

  if (
    proposedCoverage &&
    typeof proposedCoverage.teamSize === "number" &&
    Array.isArray(proposedCoverage.focusDepartments)
  ) {
    const deptLabel = proposedCoverage.focusDepartments
      .filter((item) => typeof item === "string" && item.trim())
      .map((item) => {
        const value = String(item).trim();
        if (value === "dining_room") return "sala";
        if (value === "kitchen") return "cucina";
        if (value === "bar") return "bar";
        if (value === "hosting") return "accoglienza";
        return value;
      })
      .join(", ");

    const lead =
      basis === "standard_baseline"
        ? ""
        : recommendation;
    const cleanRecommendation =
      basis === "standard_baseline"
        ? recommendation.replace(/^Su copertura standard\s*/i, "").trim()
        : "";

    return [
      lead,
      cleanRecommendation,
      `Per la sera terrei ${proposedCoverage.teamSize} persone${deptLabel ? ` tra ${deptLabel}` : ""}.`,
    ]
      .filter(Boolean)
      .join(" ");
  }

  return recommendation || "";
}

function buildStaffPlanningRealityLine(taskState: NoraTaskStateV1): string {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  const staffingReality =
    liveDemand?.staffingReality && typeof liveDemand.staffingReality === "object"
      ? (liveDemand.staffingReality as Record<string, unknown>)
      : null;

  if (!staffingReality) return "";

  const availableStaff =
    typeof staffingReality.availableStaff === "number"
      ? staffingReality.availableStaff
      : null;
  const assignedStaff =
    typeof staffingReality.assignedStaff === "number"
      ? staffingReality.assignedStaff
      : null;
  const absentStaff =
    typeof staffingReality.absentStaff === "number"
      ? staffingReality.absentStaff
      : null;
  const shortage =
    typeof staffingReality.shortageAgainstProposal === "number"
      ? staffingReality.shortageAgainstProposal
      : null;
  const realityScope =
    typeof staffingReality.realityScope === "string"
      ? staffingReality.realityScope.trim()
      : "";
  const availableMembers = Array.isArray(staffingReality.availableStaffMembers)
    ? (staffingReality.availableStaffMembers as Array<Record<string, unknown>>)
    : [];

  if (realityScope === "weekly_roster") {
    const names = availableMembers
      .map((item) =>
        typeof item.fullName === "string" ? item.fullName.trim() : "",
      )
      .filter(Boolean)
      .slice(0, 6);
    if (names.length) {
      return `Personale: ragioniamo sui nomi del locale, non su reparti astratti: ${names.join(", ")}${availableStaff !== null && availableStaff > names.length ? ` e altri ${availableStaff - names.length}` : ""}.`;
    }
    return "Personale: non vedo ancora nomi agganciati, quindi prima di scrivere turni veri serve collegare il personale.";
  }

  if (
    availableStaff === null &&
    assignedStaff === null &&
    absentStaff === null &&
    shortage === null
  ) {
    return "";
  }

  const parts: string[] = [];
  if (availableStaff !== null) parts.push(`${availableStaff} disponibili`);
  if (assignedStaff !== null) parts.push(`${assignedStaff} gia assegnati`);
  if (absentStaff !== null && absentStaff > 0) parts.push(`${absentStaff} assenti`);
  if (shortage !== null && shortage > 0) parts.push(`mancano almeno ${shortage}`);

  return parts.length ? `Organico reale: ${parts.join(", ")}.` : "";
}

function buildStaffPlanningDirectorRiskLine(taskState: NoraTaskStateV1): string {
  const risk =
    taskState.collectedFacts.directorStaffingRisk &&
    typeof taskState.collectedFacts.directorStaffingRisk === "object"
      ? (taskState.collectedFacts.directorStaffingRisk as Record<string, unknown>)
      : null;

  if (!risk || risk.shouldEscalate !== true) return "";

  const severity =
    typeof risk.severity === "string" ? risk.severity.trim().toLowerCase() : "";
  const summary =
    typeof risk.summary === "string" ? risk.summary.trim() : "";

  if (!summary) return "";

  if (severity === "critical") {
    return `Segnale Director: ${summary}`;
  }

  return `Attenzione: ${summary}`;
}

function buildStaffPlanningAdjustmentLine(taskState: NoraTaskStateV1): string {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  const adjustment =
    liveDemand?.correctiveAdjustment &&
    typeof liveDemand.correctiveAdjustment === "object"
      ? (liveDemand.correctiveAdjustment as Record<string, unknown>)
      : null;

  if (!adjustment) return "";

  const summary =
    typeof adjustment.summary === "string" ? adjustment.summary.trim() : "";
  const actions = Array.isArray(adjustment.actions)
    ? adjustment.actions
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => String(item).trim())
    : [];

  if (!summary && !actions.length) return "";

  return [summary, actions[0] || ""].filter(Boolean).join(" ");
}

function buildStaffPlanningDraftLine(taskState: NoraTaskStateV1): string {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  const draft =
    liveDemand?.staffingDraft && typeof liveDemand.staffingDraft === "object"
      ? (liveDemand.staffingDraft as Record<string, unknown>)
      : null;

  if (!draft) return "";

  const summary = typeof draft.summary === "string" ? draft.summary.trim() : "";
  const blocks = Array.isArray(draft.blocks)
    ? (draft.blocks as Array<Record<string, unknown>>)
    : [];
  const firstBlock = blocks[0] || null;
  const blockLabel =
    firstBlock && typeof firstBlock.label === "string" ? firstBlock.label.trim() : "";
  const blockStart =
    firstBlock && typeof firstBlock.start === "string" ? firstBlock.start.trim() : "";
  const blockEnd =
    firstBlock && typeof firstBlock.end === "string" ? firstBlock.end.trim() : "";
  const headcount =
    firstBlock && typeof firstBlock.headcount === "number" ? firstBlock.headcount : null;

  const roles = Array.isArray(draft.roles)
    ? (draft.roles as Array<Record<string, unknown>>)
    : [];
  const rolePreview = roles
    .map((item) => {
      const role = typeof item.role === "string" ? item.role.trim() : "";
      const count = typeof item.count === "number" ? item.count : null;
      if (!role || count === null || count <= 0) return "";
      return `${count} ${role}`;
    })
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");

  const blockSentence =
    blockLabel && blockStart && blockEnd && headcount !== null
      ? `${blockLabel}: ${blockStart} - ${blockEnd} con ${headcount} persone.`
      : "";
  const suggestedAssignments = Array.isArray(draft.suggestedAssignments)
    ? (draft.suggestedAssignments as Array<Record<string, unknown>>)
    : [];
  const assignmentPreview = suggestedAssignments
    .map((item) => {
      const fullName =
        typeof item.fullName === "string" ? item.fullName.trim() : "";
      const role = typeof item.role === "string" ? item.role.trim() : "";
      const block =
        typeof item.blockLabel === "string" ? item.blockLabel.trim() : "";
      if (!fullName) return "";
      return `${fullName}${role ? ` come ${role}` : ""}${block ? ` su ${block}` : ""}`;
    })
    .filter(Boolean)
    .slice(0, 2)
    .join("; ");
  const assignmentStatus =
    draft.assignmentStatus && typeof draft.assignmentStatus === "object"
      ? (draft.assignmentStatus as Record<string, unknown>)
      : null;
  const weeklyRosterPlan =
    draft.weeklyRosterPlan && typeof draft.weeklyRosterPlan === "object"
      ? (draft.weeklyRosterPlan as Record<string, unknown>)
      : null;
  const weeklyRosterPlanSummary =
    weeklyRosterPlan && typeof weeklyRosterPlan.summary === "string"
      ? weeklyRosterPlan.summary.trim()
      : "";
  const weeklyRosterDays =
    weeklyRosterPlan && Array.isArray(weeklyRosterPlan.days)
      ? (weeklyRosterPlan.days as Array<Record<string, unknown>>)
      : [];
  const weeklyRosterPreview = weeklyRosterDays
    .map((day) => {
      const label = typeof day.label === "string" ? day.label.trim() : "";
      const entries = Array.isArray(day.entries)
        ? (day.entries as Array<Record<string, unknown>>)
        : [];
      const entryLine = entries
        .map((entry) => {
          const fullName =
            typeof entry.fullName === "string" ? entry.fullName.trim() : "";
          const role = typeof entry.role === "string" ? entry.role.trim() : "";
          if (!fullName) return "";
          return `${fullName}${role ? ` (${role})` : ""}`;
        })
        .filter(Boolean)
        .slice(0, 3)
        .join(", ");
      if (!label || !entryLine) return "";
      return `${label}: ${entryLine}`;
    })
    .filter(Boolean)
    .slice(0, 3)
    .join("\n");
  const statusSummary =
    assignmentStatus && typeof assignmentStatus.summary === "string"
      ? assignmentStatus.summary.trim()
      : "";
  const uncoveredRoles =
    assignmentStatus && Array.isArray(assignmentStatus.uncoveredRoles)
      ? (assignmentStatus.uncoveredRoles as unknown[])
          .filter((item) => typeof item === "string" && item.trim())
          .map((item) => String(item).trim())
          .slice(0, 2)
          .join(", ")
      : "";

  if (statusSummary.startsWith("Per la settimana")) {
    return [
      weeklyRosterPreview
        ? `Ho una prima traccia con nomi e figure reali:\n${weeklyRosterPreview}.`
        : statusSummary,
      uncoveredRoles ? `Da sistemare: ${uncoveredRoles}.` : "",
      weeklyRosterPlanSummary && !weeklyRosterPreview ? weeklyRosterPlanSummary : "",
      assignmentPreview && !weeklyRosterPreview ? `Nomi utili: ${assignmentPreview}.` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    summary,
    blockSentence,
    rolePreview ? `Ruoli base: ${rolePreview}.` : "",
    assignmentPreview ? `Pre-assegnazione: ${assignmentPreview}.` : "",
    statusSummary,
    uncoveredRoles ? `Buchi aperti: ${uncoveredRoles}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildStaffPlanningPlanDecisionLine(taskState: NoraTaskStateV1): string {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  const draft =
    liveDemand?.staffingDraft && typeof liveDemand.staffingDraft === "object"
      ? (liveDemand.staffingDraft as Record<string, unknown>)
      : null;
  const decision =
    draft?.finalPlanDecision && typeof draft.finalPlanDecision === "object"
      ? (draft.finalPlanDecision as Record<string, unknown>)
      : null;

  if (!decision) return "";

  const summary = typeof decision.summary === "string" ? decision.summary.trim() : "";
  const closeNow = Array.isArray(decision.closeNow)
    ? (decision.closeNow as unknown[])
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => String(item).trim())
    : [];
  const keepFlexible = Array.isArray(decision.keepFlexible)
    ? (decision.keepFlexible as unknown[])
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => String(item).trim())
    : [];
  const blockers = Array.isArray(decision.blockers)
    ? (decision.blockers as unknown[])
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => String(item).trim())
    : [];

  return [
    summary,
    closeNow[0] ? `Chiudi ora: ${closeNow[0]}.` : "",
    keepFlexible[0] ? `Tieni flessibile: ${keepFlexible[0]}.` : "",
    blockers[0] ? `Da verificare: ${blockers[0]}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildStaffPlanningWriteAssistLine(taskState: NoraTaskStateV1): string {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  const draft =
    liveDemand?.staffingDraft && typeof liveDemand.staffingDraft === "object"
      ? (liveDemand.staffingDraft as Record<string, unknown>)
      : null;
  const writeAssist =
    draft?.writeAssistPlan && typeof draft.writeAssistPlan === "object"
      ? (draft.writeAssistPlan as Record<string, unknown>)
      : null;

  if (!writeAssist) return "";

  const summary =
    typeof writeAssist.summary === "string" ? writeAssist.summary.trim() : "";
  const entries = Array.isArray(writeAssist.entries)
    ? (writeAssist.entries as Array<Record<string, unknown>>)
    : [];
  const firstEntry = entries[0] || null;
  const firstLine =
    firstEntry &&
    typeof firstEntry.fullName === "string" &&
    typeof firstEntry.role === "string" &&
    typeof firstEntry.startTime === "string" &&
    typeof firstEntry.endTime === "string"
      ? `${firstEntry.fullName.trim()} come ${firstEntry.role.trim()} ${firstEntry.startTime.trim()}-${firstEntry.endTime.trim()}.`
      : "";

  if (/settimana|singoli giorni|giorno per giorno/i.test(summary)) {
    return summary;
  }

  return [summary, firstLine].filter(Boolean).join(" ");
}

function buildStaffPlanningPlannerReviewLine(existingData?: Record<string, unknown> | null): string {
  const review =
    existingData?.noraPlannerReview && typeof existingData.noraPlannerReview === "object"
      ? (existingData.noraPlannerReview as Record<string, unknown>)
      : null;
  if (!review) return "";

  const lastEvent = safeText(review.lastEvent, 60);
  const metrics =
    review.metrics && typeof review.metrics === "object"
      ? (review.metrics as Record<string, unknown>)
      : null;
  const willApplyCount =
    typeof metrics?.willApplyCount === "number" && Number.isFinite(metrics.willApplyCount)
      ? Math.max(0, metrics.willApplyCount)
      : 0;
  const confirmCount =
    typeof metrics?.confirmCount === "number" && Number.isFinite(metrics.confirmCount)
      ? Math.max(0, metrics.confirmCount)
      : 0;
  const excludedCount =
    typeof metrics?.excludedCount === "number" && Number.isFinite(metrics.excludedCount)
      ? Math.max(0, metrics.excludedCount)
      : 0;
  const uncoveredCount =
    typeof metrics?.uncoveredCount === "number" && Number.isFinite(metrics.uncoveredCount)
      ? Math.max(0, metrics.uncoveredCount)
      : 0;
  const hardBlockers =
    typeof metrics?.hardBlockers === "number" && Number.isFinite(metrics.hardBlockers)
      ? Math.max(0, metrics.hardBlockers)
      : 0;
  const deptLabel = noraPlannerDeptLabelFromId(review?.deptId);
  const deptScoped =
    typeof review?.deptId === "string" && review.deptId.trim().length > 0;

  if (lastEvent === "apply_executed") {
    if (confirmCount > 0 || excludedCount > 0) {
      return deptLabel
        ? `Una parte della bozza Nora su ${deptLabel} e gia riportata sul planner, restano ${noraPlannerCountLabel(confirmCount, "riga da confermare", "righe da confermare")}.`
        : deptScoped
          ? "Una parte della bozza Nora del reparto gia aperto e gia riportata sul planner, il resto e ancora in revisione."
        : "Una parte della bozza Nora e gia riportata sul planner, il resto e ancora in revisione.";
    }
    if (willApplyCount > 0) {
      return deptLabel
        ? `La parte pronta della bozza Nora su ${deptLabel} e gia stata riportata sul planner.`
        : deptScoped
          ? "La parte pronta della bozza Nora del reparto gia aperto e gia stata riportata sul planner."
        : "La parte pronta della bozza Nora e gia stata riportata sul planner.";
    }
    return "La bozza Nora e gia passata dal planner.";
  }

  if (
    (lastEvent === "line_promoted" ||
      lastEvent === "line_excluded" ||
      lastEvent === "preview_opened") &&
    confirmCount === 0 &&
    willApplyCount > 0 &&
    uncoveredCount === 0 &&
    hardBlockers === 0
  ) {
    return deptLabel
      ? `La review Nora su ${deptLabel} e ormai pronta da chiudere sul planner con ${noraPlannerCountLabel(willApplyCount, "riga pronta", "righe pronte")}.`
      : deptScoped
        ? `La review Nora sul reparto gia aperto e ormai pronta da chiudere sul planner con ${noraPlannerCountLabel(willApplyCount, "riga pronta", "righe pronte")}.`
        : `La review Nora e ormai pronta da chiudere sul planner con ${noraPlannerCountLabel(willApplyCount, "riga pronta", "righe pronte")}.`;
  }

  if (lastEvent === "line_promoted" || lastEvent === "line_excluded") {
    return deptLabel
      ? `La bozza Nora su ${deptLabel} e gia in revisione sul planner.`
      : deptScoped
        ? "La bozza Nora del reparto gia aperto e gia in revisione sul planner."
      : "La bozza Nora e gia in revisione sul planner.";
  }

  if (lastEvent === "preview_opened") {
    return deptLabel
      ? `La bozza Nora su ${deptLabel} e gia aperta sul planner.`
      : deptScoped
        ? "La bozza Nora del reparto gia aperto e gia aperta sul planner."
      : "La bozza Nora e gia aperta sul planner.";
  }

  return "";
}

function buildStaffPlanningContinuationAnswer(
  taskState: NoraTaskStateV1,
  existingData?: Record<string, unknown> | null,
): string {
  const summary = buildStaffPlanningStateSummary(taskState);
  const liveDemandLine = buildStaffPlanningLiveDemandLine(taskState);
  const realityLine = buildStaffPlanningRealityLine(taskState);
  const directorRiskLine = buildStaffPlanningDirectorRiskLine(taskState);
  const adjustmentLine = buildStaffPlanningAdjustmentLine(taskState);
  const draftLine = buildStaffPlanningDraftLine(taskState);
  const planDecisionLine = buildStaffPlanningPlanDecisionLine(taskState);
  const writeAssistLine = buildStaffPlanningWriteAssistLine(taskState);
  const plannerReviewLine = buildStaffPlanningPlannerReviewLine(existingData);
  const targetDayLabel = noraPlannerTargetDayLabel(taskState.nextUsefulAction.payload?.target);
  const deptLabel = noraPlannerDeptLabelFromId(taskState.nextUsefulAction.payload?.reviewDeptId);
  const reviewWillApplyCount =
    typeof taskState.nextUsefulAction.payload?.reviewWillApplyCount === "number" &&
    Number.isFinite(taskState.nextUsefulAction.payload.reviewWillApplyCount)
      ? Math.max(0, taskState.nextUsefulAction.payload.reviewWillApplyCount)
      : 0;
  const lead = summary
    ? `Ok, il pezzo e chiaro: ${summary}.`
    : "Ok, restiamo sui turni.";
  const navigateLead =
    taskState.nextUsefulAction.kind === "navigate" &&
    taskState.nextUsefulAction.payload?.plannerReviewStage &&
    targetDayLabel
      ? deptLabel
        ? taskState.nextUsefulAction.payload?.plannerReviewStage === "review_ready_to_close"
          ? `Ti riporto sul planner del ${targetDayLabel} per chiudere Nora su ${deptLabel} con ${noraPlannerCountLabel(reviewWillApplyCount, "riga pronta", "righe pronte")}.`
          : `Ti riporto sul planner del ${targetDayLabel} per chiudere Nora su ${deptLabel}.`
        : taskState.nextUsefulAction.payload?.plannerReviewStage === "review_ready_to_close"
          ? `Ti riporto sul planner del ${targetDayLabel} per chiudere la review Nora gia aperta con ${noraPlannerCountLabel(reviewWillApplyCount, "riga pronta", "righe pronte")}.`
          : `Ti riporto sul planner del ${targetDayLabel} per chiudere la review Nora gia aperta.`
      : "";

  if (taskState.nextUsefulAction.kind === "ask") {
    if (taskState.entityRef?.timeframe === "week" && draftLine) {
      return [
        lead,
        realityLine,
        draftLine,
        planDecisionLine,
        writeAssistLine,
        taskState.nextUsefulAction.label,
      ]
        .filter(Boolean)
        .join("\n");
    }

    return [
      lead,
      liveDemandLine,
      realityLine,
      directorRiskLine,
      adjustmentLine,
      draftLine,
      planDecisionLine,
      writeAssistLine,
      plannerReviewLine,
      taskState.nextUsefulAction.label,
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (taskState.nextUsefulAction.kind === "navigate") {
    return [lead, navigateLead, liveDemandLine, realityLine, directorRiskLine, adjustmentLine, draftLine, planDecisionLine, writeAssistLine, plannerReviewLine, taskState.nextUsefulAction.label]
      .filter(Boolean)
      .join("\n");
  }

  if (taskState.entityRef?.timeframe === "week" && draftLine) {
    return [lead, realityLine, draftLine, planDecisionLine, writeAssistLine, plannerReviewLine, taskState.nextUsefulAction.label]
      .filter(Boolean)
      .join("\n");
  }

  return [lead, liveDemandLine, realityLine, directorRiskLine, adjustmentLine, draftLine, planDecisionLine, writeAssistLine, plannerReviewLine, taskState.nextUsefulAction.label]
    .filter(Boolean)
    .join("\n");
}

function buildRestaurantSetupStateSummary(taskState: NoraTaskStateV1): string {
  const scope =
    typeof taskState.collectedFacts.setupScope === "string"
      ? taskState.collectedFacts.setupScope
      : "";

  if (scope === "identity") return "anagrafica locale";
  if (scope === "areas_tables") return "sale e tavoli";
  if (scope === "booking_rules") return "orari e prenotazioni";
  if (scope === "team_access") return "team e accessi";
  return "impostazioni iniziali";
}

function buildRestaurantSetupPageLead(taskState: NoraTaskStateV1): string {
  const docTitle = String(taskState.sourceContext.ui?.docTitle || "").trim();
  const docSection = String(taskState.sourceContext.ui?.docSection || "").trim();
  if (docTitle) {
    if (docSection) {
      return `Sei gia dentro "${docTitle}", sezione "${docSection}".`;
    }

    return `Sei gia dentro "${docTitle}".`;
  }

  const pageLabel = humanizeAssistantUiLabel(taskState.sourceContext.ui?.pageKey);
  if (pageLabel) {
    return `Sei gia dentro ${pageLabel}.`;
  }

  const moduleLabel = humanizeAssistantUiLabel(taskState.sourceContext.ui?.moduleKey);
  if (moduleLabel) {
    return `Sei gia dentro ${moduleLabel}.`;
  }

  return "";
}

function buildRestaurantSetupRestaurantLead(taskState: NoraTaskStateV1): string {
  const identityDraft =
    taskState.collectedFacts.setupIdentityDraft &&
    typeof taskState.collectedFacts.setupIdentityDraft === "object" &&
    !Array.isArray(taskState.collectedFacts.setupIdentityDraft)
      ? (taskState.collectedFacts.setupIdentityDraft as Record<string, unknown>)
      : null;
  const displayName = String(identityDraft?.displayName || "").trim();
  return displayName ? `Per ${displayName},` : "";
}

function buildRestaurantSetupContinuationLead(args: {
  currentStep: string;
  summary: string;
}) {
  if (args.currentStep === "ready_to_configure_setup") {
    if (args.summary === "anagrafica locale") {
      return "L'anagrafica di base e gia a posto, quindi possiamo andare al pezzo dopo.";
    }

    if (args.summary === "sale e tavoli") {
      return "Sale e tavoli hanno gia una base leggibile, quindi possiamo andare al pezzo dopo.";
    }

    if (args.summary === "orari e prenotazioni") {
      return "Orari e prenotazioni hanno gia una base chiara, quindi possiamo andare al pezzo dopo.";
    }

    if (args.summary === "team e accessi") {
      return "Team e accessi hanno gia una base chiara, quindi possiamo andare al pezzo dopo.";
    }

    return "Questo pezzo del setup e gia a posto, quindi andiamo avanti.";
  }

  if (args.summary === "anagrafica locale") {
    return "Chiudiamo prima l'anagrafica del locale, senza mescolare altri pezzi.";
  }

  if (args.summary === "sale e tavoli") {
    return "Chiudiamo prima sale e tavoli, cosi la sala resta leggibile.";
  }

  if (args.summary === "orari e prenotazioni") {
    return "Chiudiamo prima orari e prenotazioni, cosi il calendario resta pulito.";
  }

  if (args.summary === "team e accessi") {
    return "Chiudiamo prima team e accessi, cosi resta chiaro chi puo usare WePAX e chi no.";
  }

  return `Chiudiamo prima ${args.summary}, poi passiamo oltre.`;
}

function buildRestaurantSetupDraftLead(taskState: NoraTaskStateV1): string {
  const summary = buildRestaurantSetupStateSummary(taskState);
  if (summary === "anagrafica locale") {
    const identityDraft =
      taskState.collectedFacts.setupIdentityDraft &&
      typeof taskState.collectedFacts.setupIdentityDraft === "object" &&
      !Array.isArray(taskState.collectedFacts.setupIdentityDraft)
        ? (taskState.collectedFacts.setupIdentityDraft as Record<string, unknown>)
        : null;
    if (!identityDraft) return "";
    const displayName = String(identityDraft.displayName || "").trim();
    const phone = String(identityDraft.phone || "").trim();
    const email = String(identityDraft.email || "").trim();
    const address = String(identityDraft.address || "").trim();
    const contactParts = [phone, email].filter(Boolean);
    return [
      displayName ? `nome ${displayName}` : "",
      contactParts.length ? `contatti ${contactParts.join(" - ")}` : "",
      address ? `indirizzo ${address}` : "",
    ]
      .filter(Boolean)
      .join(", ");
  }

  if (summary === "sale e tavoli") {
    const draft =
      taskState.collectedFacts.setupAreasTablesDraft &&
      typeof taskState.collectedFacts.setupAreasTablesDraft === "object" &&
      !Array.isArray(taskState.collectedFacts.setupAreasTablesDraft)
        ? (taskState.collectedFacts.setupAreasTablesDraft as Record<string, unknown>)
        : null;
    if (!draft) return "";
    const areaNames = Array.isArray(draft.areaNames)
      ? (draft.areaNames as unknown[]).map((x) => String(x || "").trim()).filter(Boolean)
      : [];
    const numberingMode = String(draft.numberingMode || "").trim();
    return [
      areaNames.length ? `aree ${areaNames.join(", ")}` : "",
      numberingMode === "existing"
        ? "numerazione gia esistente"
        : numberingMode === "from_scratch"
          ? "numerazione da impostare da zero"
          : "",
    ]
      .filter(Boolean)
      .join(", ");
  }

  if (summary === "orari e prenotazioni") {
    const draft =
      taskState.collectedFacts.setupBookingRulesDraft &&
      typeof taskState.collectedFacts.setupBookingRulesDraft === "object" &&
      !Array.isArray(taskState.collectedFacts.setupBookingRulesDraft)
        ? (taskState.collectedFacts.setupBookingRulesDraft as Record<string, unknown>)
        : null;
    if (!draft) return "";
    const lunchHours = String(draft.lunchHours || "").trim();
    const dinnerHours = String(draft.dinnerHours || "").trim();
    const slotMinutes = typeof draft.slotMinutes === "number" ? draft.slotMinutes : 0;
    const durationMinutes = typeof draft.durationMinutes === "number" ? draft.durationMinutes : 0;
    return [
      lunchHours ? `pranzo ${lunchHours}` : "",
      dinnerHours ? `cena ${dinnerHours}` : "",
      slotMinutes > 0 ? `slot ogni ${slotMinutes} minuti` : "",
      durationMinutes > 0 ? `durata ${durationMinutes} minuti` : "",
    ]
      .filter(Boolean)
      .join(", ");
  }

  if (summary === "team e accessi") {
    const draft =
      taskState.collectedFacts.setupTeamAccessDraft &&
      typeof taskState.collectedFacts.setupTeamAccessDraft === "object" &&
      !Array.isArray(taskState.collectedFacts.setupTeamAccessDraft)
        ? (taskState.collectedFacts.setupTeamAccessDraft as Record<string, unknown>)
        : null;
    if (!draft) return "";
    const roles = Array.isArray(draft.roles)
      ? (draft.roles as unknown[]).map((x) => String(x || "").trim()).filter(Boolean)
      : [];
    const inviteChannels = Array.isArray(draft.inviteChannels)
      ? (draft.inviteChannels as unknown[]).map((x) => String(x || "").trim()).filter(Boolean)
      : [];
    return [
      roles.length ? `ruoli ${roles.join(", ")}` : "",
      inviteChannels.length ? `inviti via ${inviteChannels.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join(", ");
  }

  return "";
}

function buildRestaurantSetupContinuationAnswer(taskState: NoraTaskStateV1): string {
  const summary = buildRestaurantSetupStateSummary(taskState);
  const pageLead = buildRestaurantSetupPageLead(taskState);
  const restaurantLead = buildRestaurantSetupRestaurantLead(taskState);
  const identityDraft =
    taskState.collectedFacts.setupIdentityDraft &&
    typeof taskState.collectedFacts.setupIdentityDraft === "object" &&
    !Array.isArray(taskState.collectedFacts.setupIdentityDraft)
      ? (taskState.collectedFacts.setupIdentityDraft as Record<string, unknown>)
      : null;
  const lead = buildRestaurantSetupContinuationLead({
    currentStep: taskState.currentStep,
    summary,
  });
  const draftLead = buildRestaurantSetupDraftLead(taskState);

  if (summary === "anagrafica locale" && identityDraft) {
    const displayName = String(identityDraft.displayName || "").trim();
    const phone = String(identityDraft.phone || "").trim();
    const email = String(identityDraft.email || "").trim();
    const address = String(identityDraft.address || "").trim();
    const contactParts = [phone, email].filter(Boolean);
    const draftLead = [
      displayName ? `nome ${displayName}` : "",
      contactParts.length
        ? `contatti ${contactParts.join(" - ")}`
        : "",
      address ? `indirizzo ${address}` : "",
    ]
      .filter(Boolean)
      .join(", ");

    if (taskState.nextUsefulAction.kind === "ask") {
      if (draftLead && !address) {
        return [lead, restaurantLead, pageLead, draftLead ? `Per ora ho gia ${draftLead}.` : "", taskState.nextUsefulAction.label]
          .filter(Boolean)
          .join(" ");
      }

      if (draftLead) {
        return [lead, restaurantLead, pageLead, `Per ora ho gia ${draftLead}.`, taskState.nextUsefulAction.label]
          .filter(Boolean)
          .join(" ");
      }
    }
  }

  if (taskState.nextUsefulAction.kind === "ask") {
    return [lead, restaurantLead, pageLead, draftLead ? `Per ora ho gia ${draftLead}.` : "", taskState.nextUsefulAction.label]
      .filter(Boolean)
      .join(" ");
  }

  return [lead, restaurantLead, pageLead, taskState.nextUsefulAction.label]
    .filter(Boolean)
    .join(" ");
}

function buildReservationManagementStateSummary(taskState: NoraTaskStateV1): string {
  const pieces: string[] = [];
  const timeframe = taskState.entityRef?.timeframe || taskState.collectedFacts.timeframe;
  const reservationFocus =
    taskState.entityRef?.reservationFocus || taskState.collectedFacts.reservationFocus;
  const serviceMoment =
    taskState.entityRef?.serviceMoment || taskState.collectedFacts.serviceMoment;

  if (reservationFocus === "calendar") pieces.push("calendario");
  if (reservationFocus === "checkin") pieces.push("check-in");
  if (reservationFocus === "customers") pieces.push("clienti");
  if (reservationFocus === "reservations") pieces.push("prenotazioni");

  if (timeframe === "today") pieces.push("oggi");
  if (timeframe === "tomorrow") pieces.push("domani");
  if (timeframe === "week") pieces.push("settimana");

  if (serviceMoment === "lunch") pieces.push("solo pranzo");
  if (serviceMoment === "dinner") pieces.push("solo cena");
  if (serviceMoment === "full_day") pieces.push("giornata intera");

  return pieces.join(", ");
}

function buildReservationManagementLead(taskState: NoraTaskStateV1): string {
  const reservationFocus =
    taskState.entityRef?.reservationFocus || taskState.collectedFacts.reservationFocus;

  if (reservationFocus === "calendar") return "Restiamo sul calendario prenotazioni.";
  if (reservationFocus === "checkin") return "Restiamo sul check-in.";
  if (reservationFocus === "customers") return "Restiamo sui clienti.";
  return "Restiamo sulle prenotazioni.";
}

function buildReservationManagementContinuationAnswer(taskState: NoraTaskStateV1): string {
  const summary = buildReservationManagementStateSummary(taskState);
  const pageLead = buildRestaurantSetupPageLead(taskState);
  const reservationFocus =
    taskState.entityRef?.reservationFocus || taskState.collectedFacts.reservationFocus;
  const lead = summary
    ? `${buildReservationManagementLead(taskState).replace(/\.$/, "")}: ho gia in mano ${summary}.`
    : buildReservationManagementLead(taskState);
  const checkinLead =
    reservationFocus === "checkin"
      ? "Gestiamo gli arrivi senza uscire da questo blocco."
      : "";
  const customersLead =
    reservationFocus === "customers"
      ? "Restiamo sulla scheda cliente e sullo storico utile."
      : "";

  if (taskState.nextUsefulAction.kind === "ask") {
    return [lead, checkinLead, customersLead, pageLead, taskState.nextUsefulAction.label]
      .filter(Boolean)
      .join(" ");
  }

  return [lead, checkinLead, customersLead, pageLead, taskState.nextUsefulAction.label]
    .filter(Boolean)
    .join(" ");
}

function buildTableManagementContinuationAnswer(taskState: NoraTaskStateV1): string {
  const pageLead = buildRestaurantSetupPageLead(taskState);
  const lead = "Restiamo su sala e tavoli.";

  return [lead, pageLead, taskState.nextUsefulAction.label].filter(Boolean).join(" ");
}

export function shouldProtectTaskStateFromDetours(args: {
  taskState?: NoraTaskStateV1 | null;
  userMessage: string;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
}): boolean {
  const taskState = args.taskState ?? null;
  if (!taskState) return false;

  const text = normalizeTaskStateText(args.userMessage);
  if (!text) return false;

  if (taskState.taskKind === "reservation_management") {
    if (isReservationCrudIntent(args.parsed)) return false;
    return isShortTaskFollowUp(text) || isReservationManagementCoherentFollowUp(text);
  }

  if (taskState.taskKind === "table_management") {
    if (isReservationCrudIntent(args.parsed)) return false;
    return isShortTaskFollowUp(text) || isTableManagementCoherentFollowUp(text);
  }

  if (isExplicitDomainSwitch(text, args.parsed)) return false;

  if (taskState.taskKind === "staff_planning") {
    return isShortTaskFollowUp(text) || isStaffPlanningCoherentFollowUp(text);
  }

  if (taskState.taskKind === "restaurant_setup") {
    return isShortTaskFollowUp(text) || isRestaurantSetupCoherentFollowUp(text);
  }

  return false;
}

export function buildTaskStateContinuationDecision(args: {
  taskState?: NoraTaskStateV1 | null;
  activeFlowType?: string | null;
  existingData?: Record<string, unknown> | null;
  userMessage: string;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  forceDecision?: boolean;
  decisionReason?: string | null;
}):
  | {
      answer: string;
      action: AssistantAction;
      flowSuggested: {
        type: string;
        data: Record<string, unknown>;
      };
      reason: string;
    }
  | null {
  const taskState = args.taskState ?? null;
  if (!taskState) return null;
  if (!args.forceDecision && !shouldProtectTaskStateFromDetours(args)) return null;

  if (taskState.taskKind === "staff_planning") {
    const refreshedTaskState: NoraTaskStateV1 = {
      ...taskState,
      sourceContext: {
        origin: "followup",
        ui: normalizeUiContext(args.uiContext),
        lastUserMessage: safeText(args.userMessage, 320) || undefined,
      },
      updatedAt: new Date().toISOString(),
    };

    const inferredAgenda = inferAgendaFromTaskState(refreshedTaskState);
    if (!inferredAgenda) return null;
    const runtimeAction = resolveTaskStateRuntimeAction({
      taskState: refreshedTaskState,
      uiContext: args.uiContext,
      existingData: args.existingData,
    });
    const answer = buildStaffPlanningContinuationAnswer(
      runtimeAction.effectiveTaskState,
      args.existingData,
    );

    return {
      answer,
      action: runtimeAction.action,
      flowSuggested: {
        type: safeText(args.activeFlowType, 80) || "staff_planning",
        data: {
          ...buildTaskStateFlowData({
            existingData: args.existingData,
            agenda: inferredAgenda,
            taskState: runtimeAction.effectiveTaskState,
          }),
          ...runtimeAction.flowDataPatch,
        },
      },
      reason:
        args.decisionReason ||
        `task_state_staff_planning_continuation_${runtimeAction.reason}`,
    };
  }

  if (taskState.taskKind === "restaurant_setup") {
    const refreshedTaskState: NoraTaskStateV1 = {
      ...taskState,
      sourceContext: {
        origin: "followup",
        ui: normalizeUiContext(args.uiContext),
        lastUserMessage: safeText(args.userMessage, 320) || undefined,
      },
      updatedAt: new Date().toISOString(),
    };

    const inferredAgenda = inferAgendaFromTaskState(refreshedTaskState);
    if (!inferredAgenda) return null;
    const runtimeAction = resolveTaskStateRuntimeAction({
      taskState: refreshedTaskState,
      uiContext: args.uiContext,
      existingData: args.existingData,
    });

    return {
      answer: buildRestaurantSetupContinuationAnswer(
        runtimeAction.effectiveTaskState,
      ),
      action: runtimeAction.action,
      flowSuggested: {
        type: safeText(args.activeFlowType, 80) || "generic_operational_support",
        data: {
          ...buildTaskStateFlowData({
            existingData: args.existingData,
            agenda: inferredAgenda,
            taskState: runtimeAction.effectiveTaskState,
          }),
          ...runtimeAction.flowDataPatch,
        },
      },
      reason:
        args.decisionReason ||
        `task_state_restaurant_setup_continuation_${runtimeAction.reason}`,
    };
  }

  if (taskState.taskKind === "reservation_management") {
    const refreshedTaskState: NoraTaskStateV1 = {
      ...taskState,
      sourceContext: {
        origin: "followup",
        ui: normalizeUiContext(args.uiContext),
        lastUserMessage: safeText(args.userMessage, 320) || undefined,
      },
      updatedAt: new Date().toISOString(),
    };

    const inferredAgenda = inferAgendaFromTaskState(refreshedTaskState);
    if (!inferredAgenda) return null;
    const runtimeAction = resolveTaskStateRuntimeAction({
      taskState: refreshedTaskState,
      uiContext: args.uiContext,
      existingData: args.existingData,
    });

    return {
      answer: buildReservationManagementContinuationAnswer(
        runtimeAction.effectiveTaskState,
      ),
      action: runtimeAction.action,
      flowSuggested: {
        type: safeText(args.activeFlowType, 80) || "generic_operational_support",
        data: {
          ...buildTaskStateFlowData({
            existingData: args.existingData,
            agenda: inferredAgenda,
            taskState: runtimeAction.effectiveTaskState,
          }),
          ...runtimeAction.flowDataPatch,
        },
      },
      reason:
        args.decisionReason ||
        `task_state_reservation_management_continuation_${runtimeAction.reason}`,
    };
  }

  if (taskState.taskKind === "table_management") {
    const refreshedTaskState: NoraTaskStateV1 = {
      ...taskState,
      sourceContext: {
        origin: "followup",
        ui: normalizeUiContext(args.uiContext),
        lastUserMessage: safeText(args.userMessage, 320) || undefined,
      },
      updatedAt: new Date().toISOString(),
    };

    const inferredAgenda = inferAgendaFromTaskState(refreshedTaskState);
    if (!inferredAgenda) return null;
    const runtimeAction = resolveTaskStateRuntimeAction({
      taskState: refreshedTaskState,
      uiContext: args.uiContext,
      existingData: args.existingData,
    });

    return {
      answer: buildTableManagementContinuationAnswer(
        runtimeAction.effectiveTaskState,
      ),
      action: runtimeAction.action,
      flowSuggested: {
        type: safeText(args.activeFlowType, 80) || "generic_operational_support",
        data: {
          ...buildTaskStateFlowData({
            existingData: args.existingData,
            agenda: inferredAgenda,
            taskState: runtimeAction.effectiveTaskState,
          }),
          ...runtimeAction.flowDataPatch,
        },
      },
      reason:
        args.decisionReason ||
        `task_state_table_management_continuation_${runtimeAction.reason}`,
    };
  }

  return null;
}
