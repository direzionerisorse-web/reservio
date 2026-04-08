import { getTodayOperationalStatus } from "./assistant_today_status";
import type { NoraTaskStateV1 } from "./assistant_task_state";

type StaffPlanningDemandPressure = "low" | "medium" | "high";

type StaffPlanningLiveDemandSnapshot = {
  basis: "today_bookings" | "standard_baseline";
  timeframe: "today" | "tomorrow" | "week" | "generic";
  serviceMoment?: "lunch" | "dinner" | "full_day";
  totalGuests: number;
  totalReservations: number;
  busiestSlots: Array<{
    time: string;
    guests: number;
    reservations: number;
  }>;
  pressure: StaffPlanningDemandPressure;
  recommendation: string;
  proposedCoverage: {
    teamSize: number;
    focusDepartments: string[];
    rationale: string[];
  };
  directorAlert: {
    shouldEscalate: boolean;
    severity: "info" | "warning" | "critical";
    title: string;
    summary: string;
    facts: string[];
  };
};

function parseTimeRangeHours(timeRange?: string | null): number | null {
  const match = String(timeRange || "")
    .trim()
    .match(/^(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})$/);

  if (!match) return null;

  const start = Number(match[1]) + Number(match[2]) / 60;
  const end = Number(match[3]) + Number(match[4]) / 60;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;

  const duration = end >= start ? end - start : 24 - start + end;
  return duration > 0 ? duration : null;
}

function pickRelevantSlots(
  slots: Array<{ time: string; totalGuests: number; reservationsCount: number }>,
  serviceMoment?: "lunch" | "dinner" | "full_day",
) {
  if (!serviceMoment || serviceMoment === "full_day") return slots;

  return slots.filter((slot) => {
    const hour = Number(String(slot.time || "").slice(0, 2));
    if (!Number.isFinite(hour)) return false;
    if (serviceMoment === "lunch") return hour >= 11 && hour <= 15;
    return hour >= 18 && hour <= 23;
  });
}

function computePressure(
  slots: Array<{ totalGuests: number }>,
): StaffPlanningDemandPressure {
  const busiestGuests = Math.max(0, ...slots.map((slot) => slot.totalGuests));
  if (busiestGuests >= 40) return "high";
  if (busiestGuests >= 20) return "medium";
  return "low";
}

function buildRecommendation(args: {
  pressure: StaffPlanningDemandPressure;
  busiestSlots: Array<{ time: string; guests: number }>;
  serviceMoment?: "lunch" | "dinner" | "full_day";
}): string {
  const serviceLabel =
    args.serviceMoment === "lunch"
      ? "pranzo"
      : args.serviceMoment === "dinner"
        ? "sera"
        : "servizio";

  if (!args.busiestSlots.length) {
    return `Non vedo ancora una fascia prenotata forte sul ${serviceLabel}. Puoi costruire una base leggera e rinforzare solo se la domanda sale.`;
  }

  const topSlot = args.busiestSlots[0];
  const slotLabel = `${topSlot.time} (${topSlot.guests} ospiti)`;

  if (args.pressure === "high") {
    return `La fascia piu carica sul ${serviceLabel} e ${slotLabel}. Proteggi subito quel blocco con copertura piena su sala e passaggi critici.`;
  }

  if (args.pressure === "medium") {
    return `La fascia piu sensibile sul ${serviceLabel} e ${slotLabel}. Prepara una base solida li e tieni il resto piu flessibile.`;
  }

  return `La domanda prenotata sul ${serviceLabel} e ancora leggera. Parti con una base essenziale e concentrati soprattutto su ${slotLabel}.`;
}

function buildCoverageProposal(args: {
  pressure: StaffPlanningDemandPressure;
  serviceMoment?: "lunch" | "dinner" | "full_day";
  department?: string;
}) {
  const focusDepartments =
    args.department === "kitchen"
      ? ["kitchen", "dining_room"]
      : args.department === "bar"
        ? ["bar", "dining_room"]
        : args.department === "hosting"
          ? ["hosting", "dining_room"]
          : ["dining_room", "kitchen", "hosting"];

  if (args.pressure === "high") {
    return {
      teamSize: args.serviceMoment === "full_day" ? 7 : 4,
      focusDepartments,
      rationale: [
        "Picco prenotato alto sul blocco principale del servizio.",
        "Serve proteggere sala e punti di passaggio prima di rifinire il resto.",
      ],
    };
  }

  if (args.pressure === "medium") {
    return {
      teamSize: args.serviceMoment === "full_day" ? 5 : 3,
      focusDepartments,
      rationale: [
        "Domanda presente ma non estrema.",
        "Meglio una base solida sul blocco forte e flessibilita sugli estremi.",
      ],
    };
  }

  return {
    teamSize: args.serviceMoment === "full_day" ? 4 : 2,
    focusDepartments,
    rationale: [
      "Domanda prenotata leggera.",
      "Conviene partire essenziali e aggiungere solo se il ritmo sale.",
    ],
  };
}

function buildDirectorAlert(args: {
  pressure: StaffPlanningDemandPressure;
  serviceMoment?: "lunch" | "dinner" | "full_day";
  busiestSlots: Array<{ time: string; guests: number; reservations: number }>;
  proposedCoverage: {
    teamSize: number;
    focusDepartments: string[];
    rationale: string[];
  };
}) {
  const topSlot = args.busiestSlots[0];
  const serviceLabel =
    args.serviceMoment === "lunch"
      ? "pranzo"
      : args.serviceMoment === "dinner"
        ? "sera"
        : "servizio";

  if (args.pressure === "high") {
    return {
      shouldEscalate: true,
      severity: "critical" as const,
      title: "Rischio carenza staff sul picco",
      summary: topSlot
        ? `Possibile carenza sul ${serviceLabel} attorno alle ${topSlot.time}: ${topSlot.guests} ospiti attesi con base proposta di ${args.proposedCoverage.teamSize} persone.`
        : `Possibile carenza sul ${serviceLabel}: pressione alta con base proposta di ${args.proposedCoverage.teamSize} persone.`,
      facts: [
        `pressione=${args.pressure}`,
        `team_size=${args.proposedCoverage.teamSize}`,
        `focus=${args.proposedCoverage.focusDepartments.join(",")}`,
        ...(topSlot ? [`peak_slot=${topSlot.time}`, `peak_guests=${topSlot.guests}`] : []),
      ],
    };
  }

  if (args.pressure === "medium") {
    return {
      shouldEscalate: true,
      severity: "warning" as const,
      title: "Copertura da confermare sul blocco forte",
      summary: topSlot
        ? `Blocco piu sensibile sul ${serviceLabel} alle ${topSlot.time}. Conviene verificare se la base proposta di ${args.proposedCoverage.teamSize} persone basta davvero.`
        : `Copertura da verificare sul ${serviceLabel}.`,
      facts: [
        `pressione=${args.pressure}`,
        `team_size=${args.proposedCoverage.teamSize}`,
        `focus=${args.proposedCoverage.focusDepartments.join(",")}`,
      ],
    };
  }

  return {
    shouldEscalate: false,
    severity: "info" as const,
    title: "Copertura base sostenibile",
    summary: `Domanda leggera sul ${serviceLabel}. Nessun segnale forte di carenza staff al momento.`,
    facts: [
      `pressione=${args.pressure}`,
      `team_size=${args.proposedCoverage.teamSize}`,
      `focus=${args.proposedCoverage.focusDepartments.join(",")}`,
    ],
  };
}

export async function enrichStaffPlanningTaskStateWithLiveDemand(args: {
  taskState: NoraTaskStateV1;
  restaurantId?: string | null;
}): Promise<NoraTaskStateV1> {
  const { taskState, restaurantId } = args;

  if (taskState.taskKind !== "staff_planning" || taskState.domain !== "staff") {
    return taskState;
  }

  const planningBasis = String(taskState.collectedFacts.planningBasis || "").trim();
  const timeframe = String(taskState.collectedFacts.timeframe || "").trim();
  const serviceMoment = taskState.entityRef?.serviceMoment;
  const department =
    typeof taskState.collectedFacts.department === "string"
      ? taskState.collectedFacts.department
      : undefined;

  if (planningBasis === "booked" && timeframe === "today" && restaurantId) {
    const todayStatus = await getTodayOperationalStatus(restaurantId);
    const relevantSlots = pickRelevantSlots(
      todayStatus.slots || [],
      serviceMoment,
    );

    const busiestSlots = [...relevantSlots]
      .sort((a, b) => b.totalGuests - a.totalGuests)
      .slice(0, 3)
      .map((slot) => ({
        time: slot.time,
        guests: slot.totalGuests,
        reservations: slot.reservationsCount,
      }));

    const totalGuests = relevantSlots.reduce((sum, slot) => sum + slot.totalGuests, 0);
    const totalReservations = relevantSlots.reduce(
      (sum, slot) => sum + slot.reservationsCount,
      0,
    );
    const pressure = computePressure(relevantSlots);
    const recommendation = buildRecommendation({
      pressure,
      busiestSlots,
      serviceMoment,
    });
    const proposedCoverage = buildCoverageProposal({
      pressure,
      serviceMoment,
      department,
    });

    const liveDemand: StaffPlanningLiveDemandSnapshot = {
      basis: "today_bookings",
      timeframe: "today",
      serviceMoment,
      totalGuests,
      totalReservations,
      busiestSlots,
      pressure,
      recommendation,
      proposedCoverage,
      directorAlert: buildDirectorAlert({
        pressure,
        serviceMoment,
        busiestSlots,
        proposedCoverage,
      }),
    };

    return {
      ...taskState,
      collectedFacts: {
        ...taskState.collectedFacts,
        liveDemand,
        directorStaffingRisk: liveDemand.directorAlert,
      },
      constraints: [
        ...taskState.constraints.filter(
          (item) =>
            item.key !== "live_demand_basis" && item.key !== "director_staffing_risk",
        ),
        {
          key: "live_demand_basis",
          value: "Usa le prenotazioni reali di oggi come base di copertura.",
          source: "system",
        },
        ...(liveDemand.directorAlert.shouldEscalate
          ? [
              {
                key: "director_staffing_risk",
                value: liveDemand.directorAlert.summary,
                source: "system" as const,
              },
            ]
          : []),
      ],
      nextUsefulAction:
        taskState.currentStep === "ready_to_prepare"
          ? {
              kind: liveDemand.directorAlert.shouldEscalate ? "hold" : "prepare",
              label: liveDemand.directorAlert.shouldEscalate
                ? `${liveDemand.directorAlert.summary} Base proposta: ${proposedCoverage.teamSize} persone su ${proposedCoverage.focusDepartments.join(", ")}.`
                : `${recommendation} Base proposta: ${proposedCoverage.teamSize} persone su ${proposedCoverage.focusDepartments.join(", ")}.`,
              payload: {
                liveDemand,
              },
            }
          : taskState.nextUsefulAction,
      updatedAt: new Date().toISOString(),
    };
  }

  if (planningBasis !== "standard") {
    return taskState;
  }

  const durationHours = parseTimeRangeHours(
    typeof taskState.collectedFacts.timeRange === "string"
      ? taskState.collectedFacts.timeRange
      : null,
  );
  const standardPressure: StaffPlanningDemandPressure =
    serviceMoment === "full_day" || (durationHours !== null && durationHours >= 8)
      ? "high"
      : serviceMoment === "dinner" || (durationHours !== null && durationHours >= 5)
        ? "medium"
        : "low";

  const recommendation =
    standardPressure === "high"
      ? "Su copertura standard questo blocco va trattato come servizio pieno: parti con una base larga e rifinisci dopo."
      : standardPressure === "medium"
        ? "Su copertura standard qui conviene una base intermedia gia pronta sul blocco principale."
        : "Su copertura standard puoi partire con una base essenziale e rinforzare solo se il ritmo sale.";

  const proposedCoverage = buildCoverageProposal({
    pressure: standardPressure,
    serviceMoment,
    department,
  });

  const liveDemand: StaffPlanningLiveDemandSnapshot = {
    basis: "standard_baseline",
    timeframe:
      timeframe === "today" || timeframe === "tomorrow" || timeframe === "week"
        ? timeframe
        : "generic",
    serviceMoment,
    totalGuests: 0,
    totalReservations: 0,
    busiestSlots: [],
    pressure: standardPressure,
    recommendation,
    proposedCoverage,
    directorAlert: buildDirectorAlert({
      pressure: standardPressure,
      serviceMoment,
      busiestSlots: [],
      proposedCoverage,
    }),
  };

  return {
    ...taskState,
    collectedFacts: {
      ...taskState.collectedFacts,
      liveDemand,
      directorStaffingRisk: liveDemand.directorAlert,
    },
    constraints: [
      ...taskState.constraints.filter(
        (item) =>
          item.key !== "live_demand_basis" && item.key !== "director_staffing_risk",
      ),
      {
        key: "live_demand_basis",
        value:
          planningBasis === "standard"
            ? "Usa una baseline standard prudente finche non arrivano dati vivi di domanda o disponibilita staff."
            : "Usa le prenotazioni reali di oggi come base di copertura.",
        source: "system",
      },
      ...(liveDemand.directorAlert.shouldEscalate
        ? [
            {
              key: "director_staffing_risk",
              value: liveDemand.directorAlert.summary,
              source: "system" as const,
            },
          ]
        : []),
    ],
    nextUsefulAction:
      taskState.currentStep === "ready_to_prepare"
        ? {
            kind: liveDemand.directorAlert.shouldEscalate ? "hold" : "prepare",
            label: liveDemand.directorAlert.shouldEscalate
              ? `${liveDemand.directorAlert.summary} Base proposta: ${proposedCoverage.teamSize} persone su ${proposedCoverage.focusDepartments.join(", ")}.`
              : `${recommendation} Base proposta: ${proposedCoverage.teamSize} persone su ${proposedCoverage.focusDepartments.join(", ")}.`,
            payload: {
              liveDemand,
            },
          }
        : taskState.nextUsefulAction,
    updatedAt: new Date().toISOString(),
  };
}
