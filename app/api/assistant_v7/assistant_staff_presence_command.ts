import type { ActiveFlow, AssistantReply } from "./1_core";
import { buildReply } from "./1_core";
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { isExplicitStaffPresenceCommand } from "./assistant_nora_explicit_module_commands";

export type StaffPresenceCommandFlowData = {
  kind: "staff_presence_confirmation";
  restaurantId: string;
  staffId: string;
  staffName: string;
  serviceDate: string;
  startTime: string;
  endTime: string;
  role: string;
  sourceUserMessage: string;
};

type StaffPresenceCommandResult = {
  reply: AssistantReply;
  flowToSet?: ActiveFlow;
  reason: string;
};

type StaffCandidate = {
  id: string;
  full_name: string;
  job_title?: string | null;
  role_id?: string | null;
  is_active?: boolean | null;
};

function compact(input: unknown, max = 180) {
  return String(input ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(input: unknown) {
  return compact(input, 240)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function titleName(input: string) {
  return compact(input, 80)
    .replace(/\b([a-zà-ÿ])/gi, (letter) => letter.toUpperCase())
    .trim();
}

function todayIso() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

function addDaysIso(base: string, days: number) {
  const d = new Date(`${base}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function readServiceDate(message: string) {
  const text = normalizeText(message);
  const today = todayIso();

  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/u)?.[1];
  if (iso) return iso;

  const slash = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/u);
  if (slash) {
    const day = slash[1].padStart(2, "0");
    const month = slash[2].padStart(2, "0");
    const yearRaw = slash[3] || today.slice(0, 4);
    const year = yearRaw.length === 2 ? `20${yearRaw}` : yearRaw;
    return `${year}-${month}-${day}`;
  }

  if (/\bdomani\b/u.test(text)) return addDaysIso(today, 1);
  if (/\boggi\b/u.test(text)) return today;

  return "";
}

function normalizeTime(hour: string, minute?: string) {
  const h = Number(hour);
  const m = minute ? Number(minute) : 0;
  if (!Number.isFinite(h) || h < 0 || h > 23) return "";
  if (!Number.isFinite(m) || m < 0 || m > 59) return "";
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function readTimeRange(message: string) {
  const text = normalizeText(message);
  const range = text.match(
    /\b(?:dalle|da)\s+(\d{1,2})(?::?(\d{2}))?\s+(?:alle|a)\s+(\d{1,2})(?::?(\d{2}))?/u,
  );
  if (!range) return null;

  const startTime = normalizeTime(range[1], range[2]);
  const endTime = normalizeTime(range[3], range[4]);
  if (!startTime || !endTime) return null;

  return { startTime, endTime };
}

function readStaffNameHint(message: string) {
  const text = normalizeText(message);
  const patterns = [
    /\bpresente\s+(?:oggi|domani|dopodomani)?\s*([a-z][a-z' -]{1,50})(?=\s+(?:dalle|da|alle|come|in|$))/u,
    /\b(?:segna|segni|segnami|aggiungi|metti|registra)\s+([a-z][a-z' -]{1,50})\s+(?:presente|in turno)\b/u,
    /\b([a-z][a-z' -]{1,50})\s+(?:presente|in turno)\b/u,
  ];

  const stop = /^(mi|me|per favore|presente|presenza|oggi|domani|dopodomani|staff|persona|turno|dalle|alle)$/u;

  for (const pattern of patterns) {
    const raw = compact(text.match(pattern)?.[1] || "", 80)
      .replace(/\b(?:oggi|domani|dopodomani|dalle|da|alle|come|in|turno)\b.*$/u, "")
      .trim();
    if (raw && !stop.test(raw)) return titleName(raw);
  }

  return "";
}

function isConfirmation(message: string) {
  const text = normalizeText(message);
  return /^(si|sì|ok|okay|confermo|conferma|procedi|vai|salva|segna)$/u.test(text) ||
    /\b(confermo|conferma presenza|procedi|salva presenza|segnala presente)\b/u.test(text);
}

function isCancellation(message: string) {
  const text = normalizeText(message);
  return /^(no|annulla|lascia stare|ferma|stop)$/u.test(text);
}

function staffScore(candidate: StaffCandidate, hint: string) {
  const name = normalizeText(candidate.full_name);
  const target = normalizeText(hint);
  if (!name || !target) return 0;
  if (name === target) return 100;
  if (name.startsWith(target)) return 85;
  if (name.split(/\s+/u).some((part) => part === target)) return 80;
  if (name.includes(target)) return 65;
  if (target.includes(name)) return 55;
  return 0;
}

async function findStaffCandidate(args: {
  db: any;
  restaurantId: string;
  hint: string;
}) {
  const res = await args.db
    .from("staff_people")
    .select("id,full_name,job_title,role_id,is_active")
    .eq("restaurant_id", args.restaurantId)
    .neq("is_active", false)
    .order("full_name", { ascending: true });

  if (res.error) throw res.error;

  const scored = ((res.data ?? []) as StaffCandidate[])
    .map((candidate) => ({ candidate, score: staffScore(candidate, args.hint) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.candidate.full_name.localeCompare(b.candidate.full_name));

  const bestScore = scored[0]?.score ?? 0;
  const best = scored.filter((row) => row.score === bestScore).map((row) => row.candidate);

  return { best, all: scored.map((row) => row.candidate) };
}

async function getOrCreateShift(args: { db: any; restaurantId: string; serviceDate: string }) {
  const upsert = await args.db
    .from("service_shifts")
    .upsert(
      [{ restaurant_id: args.restaurantId, service_date: args.serviceDate, label: "Servizio", expected_pax: 0 }],
      { onConflict: "restaurant_id,service_date" },
    )
    .select("id")
    .maybeSingle();

  if (upsert.error) throw upsert.error;
  const id = compact(upsert.data?.id, 80);
  if (!id) throw new Error("shift_not_found_after_upsert");
  return id;
}

async function savePresence(args: {
  db: any;
  data: StaffPresenceCommandFlowData;
}) {
  const shiftId = await getOrCreateShift({
    db: args.db,
    restaurantId: args.data.restaurantId,
    serviceDate: args.data.serviceDate,
  });

  const existing = await args.db
    .from("service_shift_assignments")
    .select("id")
    .eq("restaurant_id", args.data.restaurantId)
    .eq("shift_id", shiftId)
    .eq("staff_id", args.data.staffId)
    .order("priority", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing.error) throw existing.error;

  const assignmentPayload = {
    restaurant_id: args.data.restaurantId,
    shift_id: shiftId,
    staff_id: args.data.staffId,
    role: args.data.role || "Staff",
    start_time: args.data.startTime,
    end_time: args.data.endTime,
    priority: 0,
    notes: "Presenza registrata da Nora Mobile dopo conferma.",
  };

  if (existing.data?.id) {
    const update = await args.db
      .from("service_shift_assignments")
      .update(assignmentPayload)
      .eq("id", existing.data.id)
      .eq("restaurant_id", args.data.restaurantId);
    if (update.error) throw update.error;
  } else {
    const insert = await args.db
      .from("service_shift_assignments")
      .insert([assignmentPayload]);
    if (insert.error) throw insert.error;
  }

  const checkinPayload = {
    restaurant_id: args.data.restaurantId,
    shift_id: shiftId,
    staff_id: args.data.staffId,
    service_date: args.data.serviceDate,
    status: "present",
    check_in_at: new Date().toISOString(),
    check_out_at: null,
  };

  const checkin = await args.db
    .from("service_shift_checkins")
    .upsert([checkinPayload], { onConflict: "shift_id,staff_id" })
    .select("id,shift_id,staff_id,service_date,status,check_in_at")
    .maybeSingle();

  if (checkin.error) throw checkin.error;

  return { shiftId, checkin: checkin.data ?? checkinPayload };
}

export function buildStaffPresenceCommandDraftForRehearsal(message: string) {
  const nameHint = readStaffNameHint(message);
  const serviceDate = readServiceDate(message);
  const timeRange = readTimeRange(message);
  return {
    shouldUse: isExplicitStaffPresenceCommand(message),
    nameHint,
    serviceDate,
    startTime: timeRange?.startTime || "",
    endTime: timeRange?.endTime || "",
    missing: [
      !nameHint ? "nome staff" : "",
      !serviceDate ? "giorno" : "",
      !timeRange ? "fascia oraria" : "",
    ].filter(Boolean),
  };
}
function buildFlowData(args: {
  restaurantId: string;
  staff: StaffCandidate;
  serviceDate: string;
  startTime: string;
  endTime: string;
  sourceUserMessage: string;
}): StaffPresenceCommandFlowData {
  return {
    kind: "staff_presence_confirmation",
    restaurantId: args.restaurantId,
    staffId: args.staff.id,
    staffName: args.staff.full_name,
    serviceDate: args.serviceDate,
    startTime: args.startTime,
    endTime: args.endTime,
    role: compact(args.staff.job_title, 80) || "Staff",
    sourceUserMessage: compact(args.sourceUserMessage, 240),
  };
}

function confirmationAnswer(data: StaffPresenceCommandFlowData) {
  return [
    `Ho trovato ${data.staffName}.`,
    "",
    "Prima di scrivere la presenza reale ti chiedo conferma:",
    `- Giorno: ${data.serviceDate}`,
    `- Fascia: ${data.startTime}-${data.endTime}`,
    `- Ruolo: ${data.role}`,
    "",
    `Scrivi "sì, conferma presenza" e la registro nel turno staff.`,
  ].join("\n");
}

function savedAnswer(data: StaffPresenceCommandFlowData) {
  return [
    `Fatto: ${data.staffName} risulta presente il ${data.serviceDate}.`,
    `Fascia registrata: ${data.startTime}-${data.endTime}.`,
    "",
    "Ho aggiornato turno staff e presenza reale. Non ho inviato messaggi e non ho toccato altri reparti.",
  ].join("\n");
}

function buildFlow(data: StaffPresenceCommandFlowData): ActiveFlow {
  return {
    type: "staff_presence_confirmation",
    step: 1,
    data,
  };
}

function readFlowData(flow: ActiveFlow): StaffPresenceCommandFlowData | null {
  const data = flow?.data;
  if (!data || typeof data !== "object") return null;
  if (data.kind !== "staff_presence_confirmation") return null;
  if (!data.restaurantId || !data.staffId || !data.serviceDate || !data.startTime || !data.endTime) {
    return null;
  }
  return data as StaffPresenceCommandFlowData;
}

export async function handleStaffPresenceCommand(args: {
  message: string;
  activeFlow: ActiveFlow;
  db: any | null;
  restaurantId?: string | null;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
}): Promise<StaffPresenceCommandResult | null> {
  const restaurantId = compact(args.restaurantId, 120);
  const pending = readFlowData(args.activeFlow);

  if (pending) {
    if (isCancellation(args.message)) {
      return {
        reason: "staff_presence_cancelled",
        reply: buildReply("Va bene, non registro nessuna presenza.", { type: "none" }, {
          intent: args.parsed,
          flowSuggested: { type: "none" },
          staffPresenceCancelled: true,
        }),
        flowToSet: null,
      };
    }

    if (!isConfirmation(args.message)) return null;

    if (!args.db || !restaurantId || restaurantId !== pending.restaurantId) {
      return {
        reason: "staff_presence_missing_scope",
        reply: buildReply("Non registro la presenza: manca un ristorante attivo affidabile.", { type: "none" }, {
          intent: args.parsed,
          flowSuggested: { type: "none" },
          staffPresenceSaved: false,
          staffPresenceReason: "missing_scope",
        }),
        flowToSet: null,
      };
    }

    const saved = await savePresence({ db: args.db, data: pending });
    return {
      reason: "staff_presence_saved",
      reply: buildReply(savedAnswer(pending), { type: "none" }, {
        intent: args.parsed,
        flowSuggested: { type: "none" },
        staffPresenceSaved: true,
        staffPresenceShiftId: saved.shiftId,
        staffPresenceCheckin: saved.checkin,
      }),
      flowToSet: null,
    };
  }

  if (!isExplicitStaffPresenceCommand(args.message)) return null;

  if (!args.db || !restaurantId) {
    return {
      reason: "staff_presence_missing_scope",
      reply: buildReply("Non posso registrare una presenza senza ristorante attivo affidabile.", { type: "none" }, {
        intent: args.parsed,
        staffPresenceSaved: false,
        staffPresenceReason: "missing_scope",
      }),
    };
  }

  const nameHint = readStaffNameHint(args.message);
  const serviceDate = readServiceDate(args.message);
  const timeRange = readTimeRange(args.message);

  const missing = [
    !nameHint ? "nome staff" : "",
    !serviceDate ? "giorno" : "",
    !timeRange ? "fascia oraria" : "",
  ].filter(Boolean);

  if (missing.length) {
    return {
      reason: "staff_presence_missing_fields",
      reply: buildReply(
        `Posso registrarla davvero, ma mi manca: ${missing.join(", ")}. Scrivimi per esempio: William presente oggi dalle 17 alle 02.`,
        { type: "none" },
        {
          intent: args.parsed,
          staffPresenceSaved: false,
          staffPresenceReason: "missing_fields",
          staffPresenceMissing: missing,
        },
      ),
    };
  }

  if (!timeRange) return null;

  const match = await findStaffCandidate({ db: args.db, restaurantId, hint: nameHint });
  if (!match.best.length) {
    return {
      reason: "staff_presence_staff_not_found",
      reply: buildReply(
        `Non trovo una persona staff compatibile con "${nameHint}". Dimmi il nome esatto come risulta in Staff.`,
        { type: "none" },
        {
          intent: args.parsed,
          staffPresenceSaved: false,
          staffPresenceReason: "staff_not_found",
          staffPresenceNameHint: nameHint,
        },
      ),
    };
  }

  if (match.best.length > 1) {
    const names = match.best.slice(0, 5).map((staff, index) => `${index + 1}. ${staff.full_name}`);
    return {
      reason: "staff_presence_staff_ambiguous",
      reply: buildReply(
        [`Ho trovato piu persone compatibili con "${nameHint}".`, "", ...names, "", "Dimmi il nome esatto e la registro dopo conferma."].join("\n"),
        { type: "none" },
        {
          intent: args.parsed,
          staffPresenceSaved: false,
          staffPresenceReason: "staff_ambiguous",
          staffPresenceCandidates: match.best.slice(0, 5).map((staff) => ({ id: staff.id, name: staff.full_name })),
        },
      ),
    };
  }

  const data = buildFlowData({
    restaurantId,
    staff: match.best[0],
    serviceDate,
    startTime: timeRange.startTime,
    endTime: timeRange.endTime,
    sourceUserMessage: args.message,
  });

  return {
    reason: "staff_presence_confirmation_required",
    reply: buildReply(confirmationAnswer(data), { type: "none" }, {
      intent: args.parsed,
      staffPresencePending: true,
      flowSuggested: buildFlow(data),
    }),
    flowToSet: buildFlow(data),
  };
}