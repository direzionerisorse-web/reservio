import type { NoraTaskStateV1 } from "./assistant_task_state";

export type TaskStateContinuationBias = {
  shouldBiasLane: boolean;
  shouldDeEmphasizeDocs: boolean;
  preferredLane: "local_operational_reply" | "director_operational_reply";
  promptBlock: string;
  shapingLead: string;
  reason: string;
};

function buildTaskStatePromptBlock(taskState: NoraTaskStateV1) {
  const humanizeUi = (value: string) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (!normalized) return "";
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
    return normalized.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  };
  const taskSummary =
    taskState.taskKind === "staff_planning"
      ? "lavoro aperto su turni e copertura staff"
      : taskState.taskKind === "restaurant_setup"
        ? "lavoro aperto su setup ristorante"
        : taskState.taskKind === "reservation_management"
          ? taskState.entityRef?.reservationFocus === "calendar" ||
            taskState.collectedFacts.reservationFocus === "calendar"
            ? "lavoro aperto su calendario prenotazioni"
            : taskState.entityRef?.reservationFocus === "checkin" ||
                taskState.collectedFacts.reservationFocus === "checkin"
              ? "lavoro aperto su check-in"
              : taskState.entityRef?.reservationFocus === "customers" ||
                  taskState.collectedFacts.reservationFocus === "customers"
                ? "lavoro aperto su clienti"
                : "lavoro aperto su prenotazioni operative"
          : taskState.taskKind === "table_management"
            ? "lavoro aperto su sala e tavoli"
        : taskState.taskKind === "staff_add_member"
          ? "lavoro aperto su inserimento membro staff"
          : "lavoro operativo aperto";

  const currentStep = String(taskState.currentStep || "").trim();
  const nextAction = String(taskState.nextUsefulAction.label || "").trim();
  const blockingQuestion = String(
    taskState.pendingQuestions.find((question) => question.required)?.question || "",
  ).trim();
  const protectedDomains = Array.isArray(taskState.antiCollisionHints?.protectedDomains)
    ? taskState.antiCollisionHints.protectedDomains
        .map((item) => String(item || "").trim())
        .filter(Boolean)
    : [];
  const docTitle = String(taskState.sourceContext.ui?.docTitle || "").trim();
  const docSection = String(taskState.sourceContext.ui?.docSection || "").trim();
  const pageLabel = humanizeUi(String(taskState.sourceContext.ui?.pageKey || ""));
  const setupReadyLine =
    taskState.taskKind === "restaurant_setup" &&
    currentStep === "ready_to_configure_setup"
      ? "- Se un blocco setup e gia chiaro, non riaprire da zero tutti i blocchi: accompagna il locale al passo dopo."
      : "";

  return [
    "CONTINUITA_LAVORO_APERTO:",
    `- lavoro_aperto: ${taskSummary}`,
    currentStep ? `- step_corrente: ${currentStep}` : "",
    blockingQuestion ? `- nodo_da_chiudere_prima: ${blockingQuestion}` : "",
    nextAction ? `- prossimo_passo_utile: ${nextAction}` : "",
    protectedDomains.length
      ? `- domini_da_non_mischiare: ${protectedDomains.join(", ")}`
      : "",
    docTitle ? `- pagina_reale_aperta: ${docTitle}` : "",
    docTitle && docSection ? `- sezione_reale_aperta: ${docSection}` : "",
    !docTitle && pageLabel ? `- pagina_reale_aperta: ${pageLabel}` : "",
    "- Il filo gia aperto va trattato come vincolo forte di continuità.",
    "- Non tornare a risposta generica, manuale o panoramica piatta se il filo e ancora vivo.",
    "- Rispondi come prosecuzione del lavoro operativo gia aperto.",
    "- Mantieni priorità e prossima azione coerenti con il filo attivo.",
    docTitle
      ? "- Se la pagina reale aperta basta gia a capire dove lavorare, usa quel nome e aiuta dentro quel punto."
      : "",
    setupReadyLine,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildTaskStateShapingLead(taskState: NoraTaskStateV1) {
  const nextAction = String(taskState.nextUsefulAction.label || "").trim();
  const blockingQuestion = String(
    taskState.pendingQuestions.find((question) => question.required)?.question || "",
  ).trim();
  const nextActionLead = nextAction
    ? `Restiamo sul filo gia aperto: ${nextAction}`
    : "";
  const blockingLead = blockingQuestion
    ? `Prima chiudiamo questo punto: ${blockingQuestion}`
    : "";
  const currentStep = String(taskState.currentStep || "").trim();

  if (taskState.taskKind === "staff_planning") {
    return (
      blockingLead ||
      nextActionLead ||
      "Restando sul piano staff già aperto, chiudiamo il passo utile adesso."
    );
  }

  if (taskState.taskKind === "restaurant_setup") {
    if (currentStep === "ready_to_configure_setup" && nextAction) {
      return `La base del setup e gia in ordine: ${nextAction}`;
    }

    if (currentStep === "ready_to_configure_setup") {
      return "La base del setup e gia in ordine, quindi portiamo avanti il locale dal blocco dopo.";
    }

    return (
      blockingLead ||
      nextActionLead ||
      "Siamo nel pezzo giusto del setup: chiudiamo quello che manca senza ripartire da zero."
    );
  }

  if (taskState.taskKind === "reservation_management") {
    const reservationFocus =
      taskState.entityRef?.reservationFocus || taskState.collectedFacts.reservationFocus;

    return (
      blockingLead ||
      nextActionLead ||
      (reservationFocus === "calendar"
        ? "Restando sul calendario prenotazioni, chiudiamo il prossimo passo utile senza allargarci."
        : reservationFocus === "checkin"
          ? "Restando sul check-in, chiudiamo il prossimo passo utile senza allargarci."
          : reservationFocus === "customers"
            ? "Restando sui clienti, chiudiamo il prossimo passo utile senza allargarci."
            : "Restando sulle prenotazioni aperte, chiudiamo il prossimo passo utile senza allargarci.")
    );
  }

  if (taskState.taskKind === "table_management") {
    return (
      blockingLead ||
      nextActionLead ||
      "Restando su sala e tavoli, chiudiamo il prossimo passo utile senza perdere il filo."
    );
  }

  if (taskState.taskKind === "staff_add_member") {
    return (
      blockingLead ||
      nextActionLead ||
      "Restando sull'inserimento staff già aperto, chiudiamo il prossimo passo utile."
    );
  }

  return (
    blockingLead ||
    nextActionLead ||
    "Restando sul lavoro operativo gia aperto, chiudiamo il prossimo passo utile."
  );
}

export function buildTaskStateContinuationBias(args: {
  taskState?: NoraTaskStateV1 | null;
  detourShieldActive?: boolean;
}): TaskStateContinuationBias | null {
  const taskState = args.taskState ?? null;
  if (!taskState || !args.detourShieldActive) return null;

  return {
    shouldBiasLane: true,
    shouldDeEmphasizeDocs: true,
    preferredLane:
      taskState.taskKind === "staff_planning"
        ? "local_operational_reply"
        : "local_operational_reply",
    promptBlock: buildTaskStatePromptBlock(taskState),
    shapingLead: buildTaskStateShapingLead(taskState),
    reason: `task_state_${taskState.taskKind}_continuation_bias`,
  };
}
