import { getTodayOperationalStatus } from "./assistant_today_status";
import type { NoraTaskStateV1 } from "./assistant_task_state";
import { createClient } from "@supabase/supabase-js";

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
  correctiveAdjustment?: {
    strategy:
      | "keep_baseline"
      | "protect_priority_departments"
      | "split_shift_blocks"
      | "defer_secondary_departments"
      | "director_confirmation_required";
    summary: string;
    actions: string[];
    protectedDepartments: string[];
    deferredDepartments: string[];
    escalationNeeded: boolean;
    reason: string;
  };
  staffingDraft?: {
    strategy: "uniform_shift" | "split_shift_blocks";
    summary: string;
    blocks: Array<{
      label: string;
      start: string;
      end: string;
      headcount: number;
      focus: string[];
      coverage: "full_block" | "opening" | "peak" | "closing";
    }>;
    roles: Array<{
      role: string;
      count: number;
      department: string;
      coverage: "full_block" | "opening" | "peak" | "closing";
    }>;
    suggestedAssignments?: Array<{
      staffId?: string;
      departmentId?: string;
      areaId?: string;
      fullName: string;
      role: string;
      blockLabel: string;
      coverage: "full_block" | "opening" | "peak" | "closing";
      source: "existing_assignment" | "available_staff";
    }>;
    weeklyRosterPlan?: {
      ready: boolean;
      summary: string;
      days: Array<{
        label: string;
        entries: Array<{
          staffId?: string;
          departmentId?: string;
          areaId?: string;
          fullName: string;
          role: string;
          startTime: string;
          endTime: string;
          status: "candidate";
        }>;
        uncoveredRoles: string[];
      }>;
    };
    assignmentStatus?: {
      alreadyAssignedCount: number;
      movableCount: number;
      uncoveredCount: number;
      preservedAssignments: string[];
      movableCandidates: string[];
      uncoveredRoles: string[];
      summary: string;
    };
    finalPlanDecision?: {
      mode: "close_now" | "close_with_hold" | "needs_director_confirmation";
      summary: string;
      closeNow: string[];
      keepFlexible: string[];
      blockers: string[];
    };
    writeAssistPlan?: {
      ready: boolean;
      summary: string;
      entries: Array<{
        staffId?: string;
        departmentId?: string;
        areaId?: string;
        fullName: string;
        role: string;
        blockLabel: string;
        coverage: "full_block" | "opening" | "peak" | "closing";
        startTime: string;
        endTime: string;
        priority: number;
        source: "existing_assignment" | "available_staff";
        sourceDetail:
          | "preserved_assignment"
          | "matched_available_staff"
          | "role_area_inferred";
      }>;
    };
  };
  staffingReality?: {
    serviceDate: string;
    realityScope?: "single_day" | "weekly_roster";
    departmentId?: string;
    activeStaff: number;
    absentStaff: number;
    availableStaff: number;
    assignedStaff: number;
    unassignedAvailableStaff: number;
    departmentAvailableStaff?: number;
    departmentAssignedStaff?: number;
    shortageAgainstProposal: number;
    availableStaffMembers: Array<{
      id: string;
      departmentId?: string;
      fullName: string;
      department?: string;
      roleId?: string;
      role?: string;
    }>;
    assignedStaffMembers: Array<{
      id: string;
      departmentId?: string;
      fullName: string;
      department?: string;
      roleId?: string;
      role?: string;
      startTime?: string;
      endTime?: string;
      priority?: number;
      areaId?: string;
    }>;
    unassignedAvailableStaffMembers: Array<{
      id: string;
      departmentId?: string;
      fullName: string;
      department?: string;
      roleId?: string;
      role?: string;
    }>;
  };
  directorAlert: {
    shouldEscalate: boolean;
    severity: "info" | "warning" | "critical";
    title: string;
    summary: string;
    facts: string[];
  };
};

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE ||
  "";

function sbAdminOrNull() {
  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE) return null;
    return createClient(SUPABASE_URL, SUPABASE_SERVICE, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return null;
  }
}

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function addDaysISO(base: string, days: number): string {
  const [y, m, d] = base.split("-").map(Number);
  if (!y || !m || !d) return base;
  const next = new Date(y, m - 1, d);
  next.setDate(next.getDate() + days);
  return getLocalISODate(next);
}

function normalizeDepartmentKind(input?: string | null) {
  const value = String(input || "").trim().toLowerCase();
  if (!value) return "";
  if (value === "dining_room") return "dining_room";
  if (value === "kitchen") return "kitchen";
  if (value === "bar") return "bar";
  if (value === "hosting") return "hosting";
  return value;
}

function matchesDepartmentKind(departmentName: string, kind: string) {
  const text = String(departmentName || "").trim().toLowerCase();
  if (!text || !kind) return false;
  if (kind === "dining_room") return /\bsala\b|\bdining\b/.test(text);
  if (kind === "kitchen") return /\bcucina\b|\bkitchen\b/.test(text);
  if (kind === "bar") return /\bbar\b/.test(text);
  if (kind === "hosting") return /\baccoglienza\b|\bhost\b|\breception\b/.test(text);
  return text === kind;
}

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

function parseTimeRange(timeRange?: string | null) {
  const match = String(timeRange || "")
    .trim()
    .match(/^(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})$/);

  if (!match) return null;

  return {
    start: `${match[1]}:${match[2]}`,
    end: `${match[3]}:${match[4]}`,
    startHour: Number(match[1]) + Number(match[2]) / 60,
    endHour: Number(match[3]) + Number(match[4]) / 60,
  };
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
        "Picco prenotato alto sulla parte principale del servizio.",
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

function departmentKindToLabel(kind?: string | null) {
  const normalized = normalizeDepartmentKind(kind);
  if (normalized === "dining_room") return "sala";
  if (normalized === "kitchen") return "cucina";
  if (normalized === "bar") return "bar";
  if (normalized === "hosting") return "accoglienza";
  return String(kind || "").trim();
}

function focusDepartmentsLabel(departments: string[]) {
  return departments.map((item) => departmentKindToLabel(item)).filter(Boolean).join(", ");
}

function defaultTimeRangeForServiceMoment(
  serviceMoment?: "lunch" | "dinner" | "full_day",
) {
  if (serviceMoment === "lunch") {
    return { start: "10:30", end: "16:00" };
  }

  if (serviceMoment === "dinner") {
    return { start: "17:00", end: "01:00" };
  }

  return { start: "10:30", end: "01:00" };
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
  staffingReality?: StaffPlanningLiveDemandSnapshot["staffingReality"];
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
        ...(args.staffingReality
          ? [`available_staff=${args.staffingReality.availableStaff}`, `assigned_staff=${args.staffingReality.assignedStaff}`, `shortage=${args.staffingReality.shortageAgainstProposal}`]
          : []),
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
        ...(args.staffingReality
          ? [`available_staff=${args.staffingReality.availableStaff}`, `assigned_staff=${args.staffingReality.assignedStaff}`, `shortage=${args.staffingReality.shortageAgainstProposal}`]
          : []),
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
      ...(args.staffingReality
        ? [`available_staff=${args.staffingReality.availableStaff}`, `assigned_staff=${args.staffingReality.assignedStaff}`, `shortage=${args.staffingReality.shortageAgainstProposal}`]
        : []),
    ],
  };
}

function buildCorrectiveAdjustment(args: {
  pressure: StaffPlanningDemandPressure;
  serviceMoment?: "lunch" | "dinner" | "full_day";
  proposedCoverage: {
    teamSize: number;
    focusDepartments: string[];
    rationale: string[];
  };
  staffingReality?: StaffPlanningLiveDemandSnapshot["staffingReality"];
}): NonNullable<StaffPlanningLiveDemandSnapshot["correctiveAdjustment"]> {
  const shortage = Number(args.staffingReality?.shortageAgainstProposal || 0);
  const protectedDepartments = [...args.proposedCoverage.focusDepartments].slice(0, 2);
  const deferredDepartments = args.proposedCoverage.focusDepartments.slice(2);

  if (shortage > 0) {
    const splitShift =
      args.serviceMoment === "dinner" || args.serviceMoment === "full_day";

    return {
      strategy: splitShift
        ? "split_shift_blocks"
        : "protect_priority_departments",
      summary: splitShift
        ? `Con questo organico non chiuderei una fascia unica: proteggi il blocco centrale e separa pre-servizio e picco.`
        : `Con questo organico conviene proteggere prima i reparti prioritari e alleggerire il resto.`,
      actions: splitShift
        ? [
            "Stringi il blocco iniziale sul necessario.",
            "Proteggi sala e passaggi critici sul picco.",
            "Valuta un secondo blocco o un rinforzo solo sulla fascia forte.",
          ]
        : [
            "Tieni coperti prima i reparti prioritari.",
            "Riduci la base sui reparti secondari.",
            "Conferma con direzione prima di chiudere il piano definitivo.",
          ],
      protectedDepartments,
      deferredDepartments,
      escalationNeeded: true,
      reason: `shortage_vs_proposal:${shortage}`,
    };
  }

  if (args.pressure === "high") {
    return {
      strategy: "protect_priority_departments",
      summary:
        "Anche se il numero regge, qui conviene proteggere prima i reparti critici e rifinire il resto dopo.",
      actions: [
        "Metti la base migliore su sala e passaggi chiave.",
        "Evita di distribuire troppo presto le persone su tutto il perimetro.",
      ],
      protectedDepartments,
      deferredDepartments,
      escalationNeeded: false,
      reason: "high_pressure_priority_protection",
    };
  }

  if (args.pressure === "medium") {
    return {
      strategy: "defer_secondary_departments",
      summary:
        "Conviene partire con una base pulita sui reparti forti e aprire i secondari solo se il ritmo sale davvero.",
      actions: [
        "Chiudi prima la parte principale del servizio.",
        "Lascia i reparti secondari in standby finche non hai conferma del carico.",
      ],
      protectedDepartments,
      deferredDepartments,
      escalationNeeded: false,
      reason: "medium_pressure_defer_secondary",
    };
  }

  return {
    strategy: "keep_baseline",
    summary: "La base proposta puo reggere senza correzioni forti per ora.",
    actions: ["Parti con la base proposta e monitora il ritmo sulla parte principale."],
    protectedDepartments,
    deferredDepartments: [],
    escalationNeeded: false,
    reason: "baseline_is_enough",
  };
}

function buildDraftRoles(args: {
  department?: string;
  teamSize: number;
  strategy: "uniform_shift" | "split_shift_blocks";
}) {
  const primaryDepartment = normalizeDepartmentKind(args.department) || "dining_room";

  if (primaryDepartment === "kitchen") {
    if (args.teamSize <= 2) {
      return [
        { role: "linea cucina", count: 1, department: "kitchen", coverage: "full_block" as const },
        { role: "supporto cucina", count: 1, department: "kitchen", coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const) },
      ];
    }

    return [
      { role: "linea cucina", count: Math.max(1, args.teamSize - 1), department: "kitchen", coverage: "full_block" as const },
      { role: "pass o supporto", count: 1, department: "kitchen", coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const) },
    ];
  }

  if (primaryDepartment === "bar") {
    if (args.teamSize <= 2) {
      return [
        { role: "banco bar", count: 1, department: "bar", coverage: "full_block" as const },
        { role: "appoggio bar", count: 1, department: "bar", coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const) },
      ];
    }

    return [
      { role: "banco bar", count: Math.max(1, args.teamSize - 1), department: "bar", coverage: "full_block" as const },
      { role: "appoggio bar", count: 1, department: "bar", coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const) },
    ];
  }

  if (primaryDepartment === "hosting") {
    return [
      { role: "accoglienza", count: 1, department: "hosting", coverage: "opening" as const },
      {
        role: "supporto accoglienza",
        count: Math.max(1, args.teamSize - 1),
        department: "hosting",
        coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const),
      },
    ];
  }

  if (args.teamSize <= 2) {
    return [
      { role: "responsabile sala", count: 1, department: "dining_room", coverage: "full_block" as const },
      { role: "servizio sala", count: 1, department: "dining_room", coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const) },
    ];
  }

  if (args.teamSize === 3) {
    return [
      { role: "responsabile sala", count: 1, department: "dining_room", coverage: "full_block" as const },
      { role: "servizio sala", count: 1, department: "dining_room", coverage: "full_block" as const },
      { role: "runner o appoggio", count: 1, department: "dining_room", coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const) },
    ];
  }

  return [
    { role: "responsabile sala", count: 1, department: "dining_room", coverage: "full_block" as const },
    { role: "servizio sala", count: Math.max(1, args.teamSize - 2), department: "dining_room", coverage: "full_block" as const },
    { role: "runner o appoggio", count: 1, department: "dining_room", coverage: args.strategy === "split_shift_blocks" ? ("peak" as const) : ("full_block" as const) },
  ];
}

type StaffingDraftRoleLine = NonNullable<
  NonNullable<StaffPlanningLiveDemandSnapshot["staffingDraft"]>["roles"]
>[number];

type StaffingRealityMember = {
  id: string;
  departmentId?: string;
  fullName: string;
  department?: string;
  roleId?: string;
  role?: string;
  startTime?: string;
  endTime?: string;
  priority?: number;
  areaId?: string;
};

function normalizeMatchingText(input?: string | null) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function textHasAnyToken(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function isWeakSupportRole(role?: string | null) {
  const text = normalizeMatchingText(role);
  if (!text) return false;
  return textHasAnyToken(text, [
    "commi",
    "commis",
    "runner",
    "aiuto",
    "supporto",
    "apprendista",
    "stagista",
  ]);
}

function isDiningLeadershipRole(role?: string | null) {
  const text = normalizeMatchingText(role);
  if (!text) return false;
  if (
    textHasAnyToken(text, [
      "commi",
      "commis",
      "runner",
      "barman",
      "barista",
      "pass",
      "pizzeria",
      "cucina",
      "aiuto",
      "supporto",
    ])
  ) {
    return false;
  }

  return textHasAnyToken(text, [
    "chef de rang",
    "responsabile",
    "capo sala",
    "maitre",
    "direttore",
    "director",
    "manager",
    "referente",
  ]);
}

function isPassOrKitchenRole(role?: string | null) {
  const text = normalizeMatchingText(role);
  if (!text) return false;
  if (text.includes("chef de rang")) return false;
  return textHasAnyToken(text, ["pass", "cucina", "pizzeria", "cuoco", "chef"]);
}

function isBarRole(role?: string | null) {
  const text = normalizeMatchingText(role);
  if (!text) return false;
  return textHasAnyToken(text, ["bar", "barman", "barista", "banco"]);
}

function displayRoleForStaff(member: StaffingRealityMember, fallbackRole: string) {
  const actualRole = String(member.role || "").trim();
  if (actualRole) return actualRole;
  return fallbackRole || "supporto servizio";
}

function roleFitsDraftLine(args: {
  member: StaffingRealityMember;
  roleLine: {
    role: string;
    department: string;
    coverage: "full_block" | "opening" | "peak" | "closing";
  };
}) {
  const role = normalizeMatchingText(args.member.role);
  const targetRole = normalizeMatchingText(args.roleLine.role);
  const targetDepartment = normalizeDepartmentKind(args.roleLine.department);
  const sameDepartment =
    !!targetDepartment &&
    !!args.member.department &&
    matchesDepartmentKind(args.member.department, targetDepartment);

  if (targetRole.includes("responsabile sala")) {
    return isDiningLeadershipRole(args.member.role) && (sameDepartment || role.includes("direttore"));
  }

  if (targetRole.includes("servizio sala")) {
    if (!sameDepartment) return false;
    if (isBarRole(args.member.role) || isPassOrKitchenRole(args.member.role)) return false;
    return !!role || sameDepartment;
  }

  if (targetRole.includes("runner") || targetRole.includes("appoggio")) {
    if (!sameDepartment) return false;
    if (isBarRole(args.member.role) || isPassOrKitchenRole(args.member.role)) return false;
    return isWeakSupportRole(args.member.role) || !isDiningLeadershipRole(args.member.role);
  }

  if (targetDepartment === "bar") {
    return sameDepartment || isBarRole(args.member.role);
  }

  if (targetDepartment === "kitchen") {
    return sameDepartment || isPassOrKitchenRole(args.member.role);
  }

  if (targetDepartment === "hosting") {
    return sameDepartment || role.includes("host") || role.includes("accoglienza");
  }

  const exactRole = role && role === targetRole;
  const partialRole =
    !exactRole &&
    !!role &&
    !!targetRole &&
    (role.includes(targetRole) || targetRole.includes(role));

  return sameDepartment || !!exactRole || !!partialRole;
}

function buildDraftRoleLines(roles: StaffingDraftRoleLine[]) {
  return roles.flatMap((item) =>
    Array.from({ length: Math.max(0, item.count) }).map(() => ({
      role: item.role,
      department: item.department,
      coverage: item.coverage,
    })),
  );
}

function getCoverageLabel(
  coverage: "full_block" | "opening" | "peak" | "closing",
) {
  if (coverage === "opening") return "apertura";
  if (coverage === "peak") return "picco";
  if (coverage === "closing") return "chiusura";
  return "fascia principale";
}

function buildWeeklyRosterPlan(args: {
  roles: StaffingDraftRoleLine[];
  staffingReality?: StaffPlanningLiveDemandSnapshot["staffingReality"];
  start: string;
  end: string;
}) {
  if (args.staffingReality?.realityScope !== "weekly_roster") return null;

  const roleSlots = buildDraftRoleLines(args.roles);
  const people = (args.staffingReality.availableStaffMembers || [])
    .map((member) => ({
      id: String(member.id || "").trim(),
      fullName: String(member.fullName || "").trim(),
      departmentId: String(member.departmentId || "").trim() || undefined,
      department: String(member.department || "").trim() || undefined,
      roleId: String(member.roleId || "").trim() || undefined,
      role: String(member.role || "").trim() || undefined,
    }))
    .filter((member) => member.id && member.fullName);
  const labels = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

  if (!roleSlots.length || !people.length) {
    return {
      ready: false,
      summary:
        "Non posso stendere una traccia settimanale per nome finche mancano ruoli base o nomi staff leggibili.",
      days: labels.map((label) => ({
        label,
        entries: [],
        uncoveredRoles: roleSlots.map((slot) => slot.role).slice(0, 4),
      })),
    };
  }

  const days = labels.map((label, dayIndex) => {
    const used = new Set<string>();
    const entries: Array<{
      staffId?: string;
      departmentId?: string;
      fullName: string;
      role: string;
      startTime: string;
      endTime: string;
      status: "candidate";
    }> = [];
    const uncoveredRoles: string[] = [];

    for (let slotIndex = 0; slotIndex < roleSlots.length; slotIndex += 1) {
      const slot = roleSlots[slotIndex];
      const compatiblePeople = people.filter((person) =>
        roleFitsDraftLine({
          member: person,
          roleLine: slot,
        }),
      );
      const offset = compatiblePeople.length
        ? (dayIndex + slotIndex) % compatiblePeople.length
        : 0;
      const rotated = compatiblePeople
        .slice(offset)
        .concat(compatiblePeople.slice(0, offset));
      const candidate =
        rotated.find((person) => !used.has(person.id)) ||
        compatiblePeople.find((person) => !used.has(person.id));

      if (!candidate || used.has(candidate.id)) {
        uncoveredRoles.push(slot.role);
        continue;
      }

      used.add(candidate.id);
      entries.push({
        staffId: candidate.id,
        departmentId: candidate.departmentId,
        fullName: candidate.fullName,
        role: displayRoleForStaff(candidate, slot.role),
        startTime: args.start,
        endTime: args.end,
        status: "candidate",
      });
    }

    return {
      label,
      entries,
      uncoveredRoles,
    };
  });
  const completeDays = days.filter((day) => day.uncoveredRoles.length === 0).length;

  return {
    ready: completeDays > 0,
    summary:
      completeDays === days.length
        ? "Traccia settimanale per nomi pronta da confermare giorno per giorno."
        : `Traccia settimanale per nomi pronta su ${completeDays} giorni, con ruoli ancora da coprire sugli altri.`,
    days,
  };
}

function scoreDraftCandidate(args: {
  candidate: StaffingRealityMember;
  roleLine: {
    role: string;
    department: string;
    coverage: "full_block" | "opening" | "peak" | "closing";
  };
  source: "existing_assignment" | "available_staff";
}) {
  const candidateRole = normalizeMatchingText(args.candidate.role);
  const targetRole = normalizeMatchingText(args.roleLine.role);
  const roleFits = roleFitsDraftLine({
    member: args.candidate,
    roleLine: args.roleLine,
  });
  const targetDepartment = normalizeDepartmentKind(args.roleLine.department);
  const sameDepartment =
    !!targetDepartment &&
    !!args.candidate.department &&
    matchesDepartmentKind(args.candidate.department, targetDepartment);
  const exactRole = candidateRole && candidateRole === targetRole;
  const partialRole =
    !exactRole &&
    !!candidateRole &&
    !!targetRole &&
    (candidateRole.includes(targetRole) || targetRole.includes(candidateRole));

  let score = args.source === "existing_assignment" ? 12 : 0;
  if (!roleFits) score -= 100;
  if (sameDepartment) score += 6;
  if (exactRole) score += 5;
  else if (partialRole) score += 3;
  if (isDiningLeadershipRole(args.candidate.role) && targetRole.includes("responsabile sala")) {
    score += 8;
  }
  if (isWeakSupportRole(args.candidate.role) && targetRole.includes("responsabile sala")) {
    score -= 20;
  }
  if (args.source === "existing_assignment" && args.candidate.startTime && args.candidate.endTime) {
    score += 1;
  }

  return {
    score,
    strongMatch:
      roleFits &&
      (args.source === "existing_assignment" ||
        sameDepartment ||
        exactRole ||
        partialRole ||
        targetRole.includes("responsabile sala")),
  };
}

function selectSuggestedAssignments(args: {
  roles: StaffingDraftRoleLine[];
  staffingReality?: StaffPlanningLiveDemandSnapshot["staffingReality"];
  requestedDepartmentId?: string;
}) {
  const roleLines = buildDraftRoleLines(args.roles);
  const assignedPool: StaffingRealityMember[] =
    args.staffingReality?.assignedStaffMembers || [];
  const availablePool: StaffingRealityMember[] =
    args.staffingReality?.unassignedAvailableStaffMembers || [];
  const suggestions: NonNullable<
    NonNullable<StaffPlanningLiveDemandSnapshot["staffingDraft"]>["suggestedAssignments"]
  > = [];
  const matchedAssignedIds = new Set<string>();
  const matchedAvailableIds = new Set<string>();
  const uncoveredRoleLines: string[] = [];

  for (const roleLine of roleLines) {
    let best:
      | {
          member: StaffingRealityMember;
          source: "existing_assignment" | "available_staff";
          score: number;
          strongMatch: boolean;
        }
      | null = null;

    for (const member of assignedPool) {
      if (!member.id || matchedAssignedIds.has(member.id)) continue;
      const scored = scoreDraftCandidate({
        candidate: member,
        roleLine,
        source: "existing_assignment",
      });
      if (!best || scored.score > best.score) {
        best = {
          member,
          source: "existing_assignment",
          score: scored.score,
          strongMatch: scored.strongMatch,
        };
      }
    }

    for (const member of availablePool) {
      if (!member.id || matchedAvailableIds.has(member.id)) continue;
      const scored = scoreDraftCandidate({
        candidate: member,
        roleLine,
        source: "available_staff",
      });
      if (!best || scored.score > best.score) {
        best = {
          member,
          source: "available_staff",
          score: scored.score,
          strongMatch: scored.strongMatch,
        };
      }
    }

    if (!best || !best.strongMatch) {
      uncoveredRoleLines.push(roleLine.role);
      continue;
    }

    if (best.source === "existing_assignment") matchedAssignedIds.add(best.member.id);
    else matchedAvailableIds.add(best.member.id);

    suggestions.push({
      staffId: best.member.id,
      departmentId: best.member.departmentId || args.requestedDepartmentId,
      areaId: best.member.areaId,
      fullName: best.member.fullName,
      role: displayRoleForStaff(best.member, roleLine.role),
      blockLabel: getCoverageLabel(roleLine.coverage),
      coverage: roleLine.coverage,
      source: best.source,
    });
  }

  return {
    suggestions,
    matchedAssignedIds,
    matchedAvailableIds,
    uncoveredRoleLines,
  };
}

function buildStaffingDraft(args: {
  serviceMoment?: "lunch" | "dinner" | "full_day";
  timeRange?: string;
  department?: string;
  proposedCoverage: StaffPlanningLiveDemandSnapshot["proposedCoverage"];
  correctiveAdjustment?: StaffPlanningLiveDemandSnapshot["correctiveAdjustment"];
  staffingReality?: StaffPlanningLiveDemandSnapshot["staffingReality"];
}) {
  const parsedRange = parseTimeRange(args.timeRange);
  const fallbackRange = defaultTimeRangeForServiceMoment(args.serviceMoment);
  const start = parsedRange?.start || fallbackRange.start;
  const end = parsedRange?.end || fallbackRange.end;
  const useSplit =
    args.correctiveAdjustment?.strategy === "split_shift_blocks" ||
    args.serviceMoment === "full_day";
  const strategy = useSplit ? "split_shift_blocks" : "uniform_shift";
  const peakHeadcount = args.proposedCoverage.teamSize;
  const baseHeadcount = Math.max(1, peakHeadcount - 1);
  const focus = args.correctiveAdjustment?.protectedDepartments?.length
    ? args.correctiveAdjustment.protectedDepartments
    : args.proposedCoverage.focusDepartments;
  const roles = buildDraftRoles({
    department: args.department,
    teamSize: peakHeadcount,
    strategy,
  });
  const selectedAssignments = selectSuggestedAssignments({
    roles,
    staffingReality: args.staffingReality,
    requestedDepartmentId: args.staffingReality?.departmentId,
  });
  const realityScope = args.staffingReality?.realityScope || "single_day";
  const isWeeklyRoster = realityScope === "weekly_roster";
  const suggestedAssignments = selectedAssignments.suggestions;
  const alreadyAssignedCount = suggestedAssignments.filter(
    (item) => item.source === "existing_assignment",
  ).length;
  const movableCandidates = suggestedAssignments
    .filter((item) => item.source === "available_staff")
    .map((item) => item.fullName)
    .filter(Boolean);
  const movableCount = movableCandidates.length;
  const uncoveredRoles = selectedAssignments.uncoveredRoleLines;
  const uncoveredCount = uncoveredRoles.length;
  const assignmentStatus = {
    alreadyAssignedCount,
    movableCount,
    uncoveredCount,
    preservedAssignments: suggestedAssignments
      .filter((item) => item.source === "existing_assignment")
      .map((item) => item.fullName),
    movableCandidates,
    uncoveredRoles,
    summary:
      isWeeklyRoster && suggestedAssignments.length > 0
        ? `Per la settimana ho gia nomi e figure da distribuire: ${suggestedAssignments
            .map((item) => item.fullName)
            .filter(Boolean)
            .slice(0, 4)
            .join(", ")}${suggestedAssignments.length > 4 ? "..." : ""}. Li preparo giorno per giorno, senza trasformarli in presenze finte.`
        : isWeeklyRoster
          ? "Per la settimana non vedo ancora nomi del personale agganciati: senza nomi non preparo una bozza applicabile."
          : uncoveredCount > 0
        ? `Terrei ${alreadyAssignedCount} gia assegnati, posso muovere ${movableCount} persone coerenti e resta un buco di ${uncoveredCount}.`
        : movableCount > 0
          ? `Terrei ${alreadyAssignedCount} gia assegnati e posso completare la base con ${movableCount} persone libere coerenti.`
          : alreadyAssignedCount > 0
            ? `La base poggia gia su ${alreadyAssignedCount} persone assegnate.`
            : "Non vedo ancora persone forti gia agganciate su questo blocco.",
  };
  const finalPlanDecision = {
    mode:
      args.correctiveAdjustment?.escalationNeeded === true || uncoveredCount > 0
        ? ("needs_director_confirmation" as const)
        : strategy === "split_shift_blocks" || movableCount > 0
          ? ("close_with_hold" as const)
          : ("close_now" as const),
    summary:
      isWeeklyRoster
        ? "Per la settimana conviene mettere i nomi reali sui singoli giorni e confermare solo i buchi rimasti."
        : args.correctiveAdjustment?.escalationNeeded === true || uncoveredCount > 0
        ? "Chiuderei subito solo il presidio minimo e lascerei il resto in conferma direzione."
        : strategy === "split_shift_blocks"
          ? "Chiuderei subito il blocco centrale e lascerei flessibili apertura o chiusura."
          : "Questa base si puo chiudere subito senza forzare altri aggiustamenti.",
    closeNow:
      isWeeklyRoster
        ? [
            "Prepara una base serale giorno per giorno usando i nomi del personale.",
            "Lascia scoperti solo i ruoli senza persona reale.",
          ]
        : strategy === "split_shift_blocks"
        ? [
            "Chiudi subito il blocco di picco con i ruoli chiave.",
            "Tieni fermi i presidi gia assegnati che reggono il servizio.",
          ]
        : [
            `Chiudi subito la parte principale con ${peakHeadcount} persone.`,
            "Fissa subito i ruoli base che reggono il servizio.",
          ],
    keepFlexible:
      strategy === "split_shift_blocks"
        ? ["Apertura", "Chiusura"]
        : movableCount > 0
          ? ["Supporti secondari", "Eventuali rinforzi"]
          : [],
    blockers: [
      ...(uncoveredRoles.length > 0
        ? uncoveredRoles.map((role) => `Ruolo scoperto: ${role}`)
        : []),
      ...(args.correctiveAdjustment?.escalationNeeded === true
        ? ["Serve conferma direzione prima di chiudere tutto il piano."]
        : []),
    ],
  };
  const blockByCoverage = new Map(
    (useSplit
      ? [
          { coverage: "opening", start, end: args.serviceMoment === "full_day" ? "15:30" : "20:00" },
          { coverage: "peak", start: args.serviceMoment === "full_day" ? "12:00" : "20:00", end: args.serviceMoment === "full_day" ? "15:00" : "23:00" },
          { coverage: "closing", start: args.serviceMoment === "full_day" ? "19:00" : "23:00", end },
        ]
      : [{ coverage: "full_block", start, end }]).map((item) => [item.coverage, item]),
  );
  const writeAssistPlan = {
    ready: suggestedAssignments.length > 0 && !isWeeklyRoster,
    summary:
      isWeeklyRoster && suggestedAssignments.length > 0
        ? "Ho i nomi del personale: preparo una traccia serale sui singoli giorni e lascio da confermare solo i punti dubbi."
        : suggestedAssignments.length > 0
        ? "Bozza pronta da riportare nel day planner senza scrittura automatica."
        : isWeeklyRoster
          ? "Mi servono i nomi del personale prima di preparare turni settimanali applicabili."
          : "Non ho ancora abbastanza persone agganciate per preparare una bozza applicabile.",
    entries: suggestedAssignments
      .map((item, index) => {
        const timing = blockByCoverage.get(item.coverage);
        if (!timing) return null;
        return {
          staffId: item.staffId,
          departmentId: item.departmentId,
          areaId: item.areaId,
          fullName: item.fullName,
          role: item.role,
          blockLabel: item.blockLabel,
          coverage: item.coverage,
          startTime: timing.start,
          endTime: timing.end,
          priority: index === 0 ? 0 : 1,
          source: item.source,
          sourceDetail:
            item.source === "existing_assignment"
              ? ("preserved_assignment" as const)
              : item.areaId
                ? ("role_area_inferred" as const)
                : ("matched_available_staff" as const),
        };
      })
      .filter((item): item is NonNullable<typeof item> => !!item),
  };
  const weeklyRosterPlan = buildWeeklyRosterPlan({
    roles,
    staffingReality: args.staffingReality,
    start,
    end,
  });

  if (useSplit) {
    return {
      strategy,
      summary: `Bozza operativa: base a ${baseHeadcount} persone in apertura e rinforzo a ${peakHeadcount} sul blocco forte.`,
      blocks: [
        {
          label: "apertura",
          start,
          end: args.serviceMoment === "full_day" ? "15:30" : "20:00",
          headcount: baseHeadcount,
          focus,
          coverage: "opening",
        },
        {
          label: "picco",
          start: args.serviceMoment === "full_day" ? "12:00" : "20:00",
          end: args.serviceMoment === "full_day" ? "15:00" : "23:00",
          headcount: peakHeadcount,
          focus,
          coverage: "peak",
        },
        {
          label: "chiusura",
          start: args.serviceMoment === "full_day" ? "19:00" : "23:00",
          end,
          headcount: baseHeadcount,
          focus,
          coverage: "closing",
        },
      ],
      roles,
      suggestedAssignments,
      weeklyRosterPlan: weeklyRosterPlan || undefined,
      assignmentStatus,
      finalPlanDecision,
      writeAssistPlan,
    } satisfies NonNullable<StaffPlanningLiveDemandSnapshot["staffingDraft"]>;
  }

  return {
    strategy,
    summary: `Bozza operativa: fascia ${start} - ${end} con ${peakHeadcount} persone sulla parte principale del servizio.`,
    blocks: [
      {
        label: "fascia principale",
        start,
        end,
        headcount: peakHeadcount,
        focus,
        coverage: "full_block",
      },
    ],
    roles,
    suggestedAssignments,
    weeklyRosterPlan: weeklyRosterPlan || undefined,
    assignmentStatus,
    finalPlanDecision,
    writeAssistPlan,
  } satisfies NonNullable<StaffPlanningLiveDemandSnapshot["staffingDraft"]>;
}

async function fetchStaffingReality(args: {
  restaurantId: string;
  serviceDate: string;
  department?: string;
  proposedCoverageTeamSize: number;
}) {
  const sb = sbAdminOrNull();
  if (!sb) return null;

  const [staffRes, absRes, assignRes, deptRes, rolesRes] = await Promise.all([
    sb
      .from("staff_people")
      .select("id, full_name, department_id, role_id, job_title, is_active")
      .eq("restaurant_id", args.restaurantId)
      .eq("is_active", true),
    sb
      .from("staff_absences")
      .select("staff_id, date_from, date_to")
      .eq("restaurant_id", args.restaurantId)
      .lte("date_from", args.serviceDate)
      .gte("date_to", args.serviceDate),
    sb
      .from("service_shift_assignments")
      .select("staff_id, role, area_id, start_time, end_time, priority")
      .eq("restaurant_id", args.restaurantId)
      .eq("service_date", args.serviceDate),
    sb
      .from("ops_departments")
      .select("id, name")
      .eq("restaurant_id", args.restaurantId),
    sb
      .from("ops_roles")
      .select("id, name")
      .eq("restaurant_id", args.restaurantId),
  ]);
  const areaRuleRes = await sb
    .from("ops_role_area_rules")
    .select("role_id, mode, allowed_area_ids")
    .eq("restaurant_id", args.restaurantId);

  const staffRows = Array.isArray(staffRes.data) ? staffRes.data : [];
  const absenceRows = Array.isArray(absRes.data) ? absRes.data : [];
  const assignmentRows = Array.isArray(assignRes.data) ? assignRes.data : [];
  const departmentRows = Array.isArray(deptRes.data) ? deptRes.data : [];
  const roleRows = Array.isArray(rolesRes.data) ? rolesRes.data : [];
  const areaRuleRows = Array.isArray(areaRuleRes.data) ? areaRuleRes.data : [];

  const absentIds = new Set(
    absenceRows.map((row: any) => String(row?.staff_id || "").trim()).filter(Boolean),
  );
  const assignedIds = new Set(
    assignmentRows.map((row: any) => String(row?.staff_id || "").trim()).filter(Boolean),
  );
  const deptIdByKind = new Map<string, string>();
  const departmentNameById = new Map<string, string>();
  const roleNameById = new Map<string, string>();
  const assignmentByStaffId = new Map<string, any>();
  const singleAreaIdByRoleId = new Map<string, string>();

  for (const row of departmentRows as any[]) {
    const id = String(row?.id || "").trim();
    const name = String(row?.name || "").trim();
    if (!id || !name) continue;
    departmentNameById.set(id, name);
    for (const kind of ["dining_room", "kitchen", "bar", "hosting"]) {
      if (matchesDepartmentKind(name, kind) && !deptIdByKind.has(kind)) {
        deptIdByKind.set(kind, id);
      }
    }
  }

  for (const row of roleRows as any[]) {
    const id = String(row?.id || "").trim();
    const name = String(row?.name || "").trim();
    if (!id || !name) continue;
    roleNameById.set(id, name);
  }

  for (const row of assignmentRows as any[]) {
    const staffId = String(row?.staff_id || "").trim();
    if (!staffId || assignmentByStaffId.has(staffId)) continue;
    assignmentByStaffId.set(staffId, row);
  }

  for (const row of areaRuleRows as any[]) {
    const roleId = String(row?.role_id || "").trim();
    const mode = String(row?.mode || "").trim();
    const allowedAreaIds = Array.isArray(row?.allowed_area_ids)
      ? row.allowed_area_ids
          .map((item: unknown) => String(item || "").trim())
          .filter(Boolean)
      : [];
    if (!roleId || mode !== "ONLY_LIST" || allowedAreaIds.length !== 1) continue;
    singleAreaIdByRoleId.set(roleId, allowedAreaIds[0]);
  }

  const departmentKind = normalizeDepartmentKind(args.department);
  const departmentId = deptIdByKind.get(departmentKind);
  const activeStaff = staffRows.length;
  const availableRows = staffRows.filter((row: any) => !absentIds.has(String(row?.id || "")));
  const availableStaffMembers = availableRows
    .map((row: any) => ({
      id: String(row?.id || "").trim(),
      departmentId: String(row?.department_id || "").trim() || undefined,
      fullName: String(row?.full_name || "").trim() || "Persona staff",
      department: departmentNameById.get(String(row?.department_id || "").trim()) || undefined,
      roleId: String(row?.role_id || "").trim() || undefined,
      role:
        String(row?.job_title || "").trim() ||
        roleNameById.get(String(row?.role_id || "").trim()) ||
        undefined,
    }))
    .filter((row) => row.id);
  const assignedStaffMembers = availableRows
    .filter((row: any) => assignedIds.has(String(row?.id || "")))
    .map((row: any) => {
      const assignment = assignmentByStaffId.get(String(row?.id || "").trim());
      return {
        id: String(row?.id || "").trim(),
        departmentId: String(row?.department_id || "").trim() || undefined,
        fullName: String(row?.full_name || "").trim() || "Persona staff",
        role:
          String(assignment?.role || "").trim() ||
          String(row?.job_title || "").trim() ||
          roleNameById.get(String(row?.role_id || "").trim()) ||
          undefined,
        department: departmentNameById.get(String(row?.department_id || "").trim()) || undefined,
        roleId: String(row?.role_id || "").trim() || undefined,
        startTime: String(assignment?.start_time || "").trim() || undefined,
        endTime: String(assignment?.end_time || "").trim() || undefined,
        areaId:
          String(assignment?.area_id || "").trim() ||
          singleAreaIdByRoleId.get(String(row?.role_id || "").trim()) ||
          undefined,
        priority:
          typeof assignment?.priority === "number" ? assignment.priority : undefined,
      };
    })
    .filter((row) => row.id);
  const unassignedAvailableStaffMembers = availableRows
    .filter((row: any) => !assignedIds.has(String(row?.id || "")))
    .map((row: any) => ({
      id: String(row?.id || "").trim(),
      departmentId: String(row?.department_id || "").trim() || undefined,
      fullName: String(row?.full_name || "").trim() || "Persona staff",
      department: departmentNameById.get(String(row?.department_id || "").trim()) || undefined,
      roleId: String(row?.role_id || "").trim() || undefined,
      role:
        String(row?.job_title || "").trim() ||
        roleNameById.get(String(row?.role_id || "").trim()) ||
        undefined,
    }))
    .filter((row) => row.id);
  const departmentAvailableStaff =
    departmentId
      ? availableRows.filter((row: any) => String(row?.department_id || "") === departmentId).length
      : undefined;
  const departmentAssignedStaff =
    departmentId
      ? availableRows.filter(
          (row: any) =>
            String(row?.department_id || "") === departmentId &&
            assignedIds.has(String(row?.id || "")),
        ).length
      : undefined;

  return {
    serviceDate: args.serviceDate,
    realityScope: "single_day" as const,
    departmentId,
    activeStaff,
    absentStaff: absentIds.size,
    availableStaff: availableRows.length,
    assignedStaff: assignedIds.size,
    unassignedAvailableStaff: availableRows.filter(
      (row: any) => !assignedIds.has(String(row?.id || "")),
    ).length,
    departmentAvailableStaff,
    departmentAssignedStaff,
    shortageAgainstProposal: Math.max(
      0,
      args.proposedCoverageTeamSize - availableRows.length,
    ),
    availableStaffMembers,
    assignedStaffMembers,
    unassignedAvailableStaffMembers,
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
  const timeRange =
    typeof taskState.collectedFacts.timeRange === "string"
      ? taskState.collectedFacts.timeRange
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
    const staffingReality = await fetchStaffingReality({
      restaurantId,
      serviceDate: getLocalISODate(),
      department,
      proposedCoverageTeamSize: proposedCoverage.teamSize,
    });
    const correctiveAdjustment = buildCorrectiveAdjustment({
      pressure,
      serviceMoment,
      proposedCoverage,
      staffingReality: staffingReality || undefined,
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
      correctiveAdjustment,
      staffingDraft: buildStaffingDraft({
        serviceMoment,
        timeRange,
        department,
        proposedCoverage,
        correctiveAdjustment,
        staffingReality: staffingReality || undefined,
      }),
      staffingReality: staffingReality || undefined,
      directorAlert: buildDirectorAlert({
        pressure,
        serviceMoment,
        busiestSlots,
        proposedCoverage,
        staffingReality: staffingReality || undefined,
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
              kind:
                liveDemand.directorAlert.shouldEscalate ||
                (staffingReality?.shortageAgainstProposal ?? 0) > 0
                  ? "hold"
                  : "prepare",
              label:
                (staffingReality?.shortageAgainstProposal ?? 0) > 0
                  ? `La base proposta richiede ${proposedCoverage.teamSize} persone ma ne vedo ${staffingReality?.availableStaff ?? 0} disponibili per ${staffingReality?.serviceDate || "quel servizio"}.`
                  : liveDemand.directorAlert.shouldEscalate
                ? `${liveDemand.directorAlert.summary} Base proposta: ${proposedCoverage.teamSize} persone su ${focusDepartmentsLabel(proposedCoverage.focusDepartments)}.`
                : `${recommendation} Base proposta: ${proposedCoverage.teamSize} persone su ${focusDepartmentsLabel(proposedCoverage.focusDepartments)}.`,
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
      ? "Su copertura standard qui conviene una base intermedia gia pronta sulla parte principale."
        : "Su copertura standard puoi partire con una base essenziale e rinforzare solo se il ritmo sale.";

  const proposedCoverage = buildCoverageProposal({
    pressure: standardPressure,
    serviceMoment,
    department,
  });
  const serviceDate =
    timeframe === "today"
      ? getLocalISODate()
      : timeframe === "tomorrow"
        ? addDaysISO(getLocalISODate(), 1)
        : "";
  const rosterProbeDate = timeframe === "week" ? getLocalISODate() : serviceDate;
  const staffingReality =
    restaurantId && rosterProbeDate
      ? await fetchStaffingReality({
          restaurantId,
          serviceDate: rosterProbeDate,
          department,
          proposedCoverageTeamSize: proposedCoverage.teamSize,
        })
      : null;
  const scopedStaffingReality =
    staffingReality && timeframe === "week"
      ? {
          ...staffingReality,
          realityScope: "weekly_roster" as const,
          serviceDate: "settimana",
          assignedStaff: 0,
          unassignedAvailableStaff: staffingReality.availableStaff,
          assignedStaffMembers: [],
          unassignedAvailableStaffMembers: staffingReality.availableStaffMembers,
          shortageAgainstProposal: Math.max(
            0,
            proposedCoverage.teamSize - staffingReality.availableStaff,
          ),
        }
      : staffingReality;
  const correctiveAdjustment = buildCorrectiveAdjustment({
    pressure: standardPressure,
    serviceMoment,
    proposedCoverage,
    staffingReality: scopedStaffingReality || undefined,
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
    correctiveAdjustment,
    staffingDraft: buildStaffingDraft({
      serviceMoment,
      timeRange,
      department,
      proposedCoverage,
      correctiveAdjustment,
      staffingReality: scopedStaffingReality || undefined,
    }),
    staffingReality: scopedStaffingReality || undefined,
    directorAlert: buildDirectorAlert({
      pressure: standardPressure,
      serviceMoment,
      busiestSlots: [],
      proposedCoverage,
      staffingReality: scopedStaffingReality || undefined,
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
            kind:
              liveDemand.directorAlert.shouldEscalate ||
              (scopedStaffingReality?.shortageAgainstProposal ?? 0) > 0
                ? "hold"
                : "prepare",
            label:
              (scopedStaffingReality?.shortageAgainstProposal ?? 0) > 0
                ? timeframe === "week"
                  ? `Per la settimana serale la base richiede ${proposedCoverage.teamSize} persone per blocco, ma vedo ${scopedStaffingReality?.availableStaff ?? 0} nomi utilizzabili: prima agganciamo i nomi reali ai giorni.`
                  : `La baseline proposta richiede ${proposedCoverage.teamSize} persone ma ne vedo ${scopedStaffingReality?.availableStaff ?? 0} disponibili per ${scopedStaffingReality?.serviceDate || "quel servizio"}.`
              : liveDemand.directorAlert.shouldEscalate
              ? `${liveDemand.directorAlert.summary} Base proposta: ${proposedCoverage.teamSize} persone su ${focusDepartmentsLabel(proposedCoverage.focusDepartments)}.`
              : timeframe === "week" && scopedStaffingReality
                ? `Ho i nomi del personale e una base serale standard da ${proposedCoverage.teamSize} persone per blocco: ora li distribuisco giorno per giorno, senza inventare presenze.`
                : `${recommendation} Base proposta: ${proposedCoverage.teamSize} persone su ${focusDepartmentsLabel(proposedCoverage.focusDepartments)}.`,
            payload: {
              liveDemand,
            },
          }
        : taskState.nextUsefulAction,
    updatedAt: new Date().toISOString(),
  };
}
