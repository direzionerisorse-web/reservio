// app/api/assistant_v7/assistant_operational_signals.ts
// Nora Operational Signal Engine Foundation V1
// Layer piccolo, proprietario e riusabile per sintetizzare
// i segnali operativi reali del turno in forma leggibile da Nora.

import type { TodayOperationalStatus } from "./assistant_today_status";

export type NoraPressureLevel = "low" | "medium" | "high";
export type NoraServiceLoad = "quiet" | "steady" | "busy" | "critical";

export type NoraOperationalSignalFlag =
  | "high_service_load"
  | "critical_service_load"
  | "area_under_pressure"
  | "waiting_list_pressure"
  | "special_notes_present"
  | "open_issues_present"
  | "no_strong_issues";

export type NoraOperationalAreaPressure = {
  area: string;
  level: NoraPressureLevel;
  reason: string;
};

export type NoraOperationalSignals = {
  serviceLoad: NoraServiceLoad;
  areaPressure: NoraOperationalAreaPressure[];
  waitingPressure: NoraPressureLevel;
  specialNotesPressure: NoraPressureLevel;
  openIssues: string[];
  summaryFlags: NoraOperationalSignalFlag[];
  shortSummary: string;
};

function asNumber(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function summarizeServiceLoad(args: {
  totalTables: number;
  occupiedTables: number;
  waitingCount: number;
  openIssuesCount: number;
}): NoraServiceLoad {
  const totalTables = asNumber(args.totalTables);
  const occupiedTables = asNumber(args.occupiedTables);
  const waitingCount = asNumber(args.waitingCount);
  const openIssuesCount = asNumber(args.openIssuesCount);

  const loadPercent =
    totalTables > 0 ? Math.round((occupiedTables / totalTables) * 100) : 0;

  if (
    loadPercent >= 90 ||
    waitingCount >= 5 ||
    (loadPercent >= 80 && openIssuesCount >= 2)
  ) {
    return "critical";
  }

  if (loadPercent >= 70 || waitingCount >= 3) {
    return "busy";
  }

  if (loadPercent > 0 || waitingCount > 0 || openIssuesCount > 0) {
    return "steady";
  }

  return "quiet";
}

function summarizeWaitingPressure(args: {
  waitingCount: number;
  waitingGuests: number;
}): NoraPressureLevel {
  const waitingCount = asNumber(args.waitingCount);
  const waitingGuests = asNumber(args.waitingGuests);

  if (waitingCount >= 4 || waitingGuests >= 12) return "high";
  if (waitingCount >= 2 || waitingGuests >= 6) return "medium";
  return "low";
}

function summarizeSpecialNotesPressure(count: number): NoraPressureLevel {
  const notesCount = asNumber(count);

  if (notesCount >= 5) return "high";
  if (notesCount >= 2) return "medium";
  return "low";
}

function buildAreaPressure(
  status: TodayOperationalStatus,
): NoraOperationalAreaPressure[] {
  const sourceAreas = Array.isArray(status.areas) ? status.areas : [];

  return sourceAreas
    .map((area) => {
      const name = String(area?.name || "").trim();
      const loadPercent = asNumber(area?.loadPercent);
      const occupiedTables = asNumber(area?.occupiedTables);
      const totalTables = asNumber(area?.totalTables);
      const reservationsCount = asNumber(area?.reservationsCount);
      const totalGuests = asNumber(area?.totalGuests);

      if (!name) return null;

      if (loadPercent >= 85) {
        return {
          area: name,
          level: "high",
          reason:
            totalTables > 0
              ? `${occupiedTables}/${totalTables} tavoli occupati`
              : "carico area alto",
        } satisfies NoraOperationalAreaPressure;
      }

      if (loadPercent >= 60 || totalGuests >= 30 || reservationsCount >= 8) {
        return {
          area: name,
          level: "medium",
          reason:
            totalTables > 0
              ? `${occupiedTables}/${totalTables} tavoli occupati`
              : "carico area sostenuto",
        } satisfies NoraOperationalAreaPressure;
      }

      return {
        area: name,
        level: "low",
        reason:
          totalGuests > 0
            ? `${totalGuests} ospiti previsti`
            : "pressione area contenuta",
      } satisfies NoraOperationalAreaPressure;
    })
    .filter((x): x is NoraOperationalAreaPressure => !!x)
    .filter((x) => x.level === "medium" || x.level === "high")
    .sort((a, b) => {
      const rank = (level: NoraPressureLevel) =>
        level === "high" ? 2 : level === "medium" ? 1 : 0;
      return rank(b.level) - rank(a.level);
    })
    .slice(0, 3);
}

function buildSummaryFlags(args: {
  serviceLoad: NoraServiceLoad;
  areaPressure: NoraOperationalAreaPressure[];
  waitingPressure: NoraPressureLevel;
  specialNotesPressure: NoraPressureLevel;
  openIssues: string[];
}): NoraOperationalSignalFlag[] {
  const flags: NoraOperationalSignalFlag[] = [];

  if (args.serviceLoad === "critical") {
    flags.push("critical_service_load");
  } else if (args.serviceLoad === "busy") {
    flags.push("high_service_load");
  }

  if (args.areaPressure.some((x) => x.level === "high" || x.level === "medium")) {
    flags.push("area_under_pressure");
  }

  if (args.waitingPressure === "medium" || args.waitingPressure === "high") {
    flags.push("waiting_list_pressure");
  }

  if (
    args.specialNotesPressure === "medium" ||
    args.specialNotesPressure === "high"
  ) {
    flags.push("special_notes_present");
  }

  if (args.openIssues.length > 0) {
    flags.push("open_issues_present");
  }

  if (!flags.length) {
    flags.push("no_strong_issues");
  }

  return flags;
}

function buildShortSummary(args: {
  serviceLoad: NoraServiceLoad;
  areaPressure: NoraOperationalAreaPressure[];
  waitingPressure: NoraPressureLevel;
  specialNotesPressure: NoraPressureLevel;
  openIssues: string[];
}): string {
  const parts: string[] = [];

  switch (args.serviceLoad) {
    case "critical":
      parts.push("Carico servizio critico");
      break;
    case "busy":
      parts.push("Carico servizio alto");
      break;
    case "steady":
      parts.push("Servizio regolare");
      break;
    default:
      parts.push("Servizio tranquillo");
      break;
  }

  const pressuredAreas = args.areaPressure
    .filter((x) => x.level === "high" || x.level === "medium")
    .map((x) => x.area)
    .slice(0, 2);

  if (pressuredAreas.length) {
    parts.push(`attenzione su ${pressuredAreas.join(" e ")}`);
  }

  if (args.waitingPressure === "high") {
    parts.push("lista d'attesa sotto pressione");
  } else if (args.waitingPressure === "medium") {
    parts.push("lista d'attesa presente");
  }

  if (args.specialNotesPressure === "high") {
    parts.push("molte note operative sensibili");
  } else if (args.specialNotesPressure === "medium") {
    parts.push("note operative da presidiare");
  }

  if (args.openIssues.length > 0) {
    parts.push("criticità operative aperte");
  }

  return parts.join(", ") || "Nessun segnale operativo forte rilevato.";
}

export function buildOperationalSignalsFromTodayStatus(
  status: TodayOperationalStatus | null | undefined,
): NoraOperationalSignals | null {
  if (!status) return null;

  const openIssues = Array.isArray(status.issues)
    ? status.issues
        .map((x) => String(x || "").trim())
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const serviceLoad = summarizeServiceLoad({
    totalTables: status.totalTables,
    occupiedTables: status.occupiedTables,
    waitingCount: status.waitingCount,
    openIssuesCount: openIssues.length,
  });

  const areaPressure = buildAreaPressure(status);

  const waitingPressure = summarizeWaitingPressure({
    waitingCount: status.waitingCount,
    waitingGuests: status.waitingGuests,
  });

  const specialNotesPressure = summarizeSpecialNotesPressure(
    Array.isArray(status.specialNotes) ? status.specialNotes.length : 0,
  );

  const summaryFlags = buildSummaryFlags({
    serviceLoad,
    areaPressure,
    waitingPressure,
    specialNotesPressure,
    openIssues,
  });

  const shortSummary = buildShortSummary({
    serviceLoad,
    areaPressure,
    waitingPressure,
    specialNotesPressure,
    openIssues,
  });

  return {
    serviceLoad,
    areaPressure,
    waitingPressure,
    specialNotesPressure,
    openIssues,
    summaryFlags,
    shortSummary:
      safeLower(shortSummary) === "nessun segnale operativo forte rilevato."
        ? "Nessun segnale operativo forte rilevato."
        : shortSummary,
  };
}