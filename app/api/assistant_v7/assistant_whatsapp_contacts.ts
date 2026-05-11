// app/api/assistant_v7/assistant_whatsapp_contacts.ts
// Risoluzione sicura dei destinatari WhatsApp per Nora.

import {
  buildAssistantChoiceCard,
  type AssistantChoiceCard,
} from "./assistant_choice_card";
import type {
  PendingWhatsAppMessage,
  WhatsAppRecipientKind,
} from "./assistant_whatsapp_action_bridge";

type SB = any;

export type WhatsAppRecipientCandidate = {
  id: string;
  kind: "customer" | "team" | "manager" | "owner" | "staff" | "table" | "manual";
  label: string;
  subtitle?: string;
  phone: string;
  confidence: "high" | "medium" | "low";
  source: "manual" | "customers" | "team" | "reservations" | "table_occupancy";
};

export type ResolveWhatsAppRecipientCandidatesInput = {
  db: SB | null;
  message: string;
  recipientKind: WhatsAppRecipientKind;
  restaurantId?: string | null;
  pendingMessage: PendingWhatsAppMessage;
  previousCandidates?: WhatsAppRecipientCandidate[] | null;
};

export type ResolveWhatsAppRecipientCandidatesResult =
  | {
      status: "open";
      answer: string;
      candidate: WhatsAppRecipientCandidate;
      whatsappUrl: string;
      candidates?: WhatsAppRecipientCandidate[];
      assistantChoiceCard?: AssistantChoiceCard | null;
    }
  | {
      status: "candidates";
      answer: string;
      candidates: WhatsAppRecipientCandidate[];
      assistantChoiceCard?: AssistantChoiceCard | null;
    }
  | {
      status: "not_found";
      answer: string;
      candidates?: WhatsAppRecipientCandidate[];
      assistantChoiceCard?: AssistantChoiceCard | null;
    };

function normalizeSearchText(input: unknown): string {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s+]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeText(input: unknown, max = 240): string {
  return String(input || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function uniqueByPhoneAndLabel(
  candidates: WhatsAppRecipientCandidate[],
): WhatsAppRecipientCandidate[] {
  const seen = new Set<string>();
  const next: WhatsAppRecipientCandidate[] = [];

  for (const candidate of candidates) {
    const key = `${candidate.phone}|${normalizeSearchText(candidate.label)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(candidate);
  }

  return next;
}

export function normalizeItalianPhoneForWhatsApp(raw: unknown): string | null {
  const original = String(raw || "").trim();
  if (!original) return null;

  let cleaned = original.replace(/[^\d+]/g, "");

  if (cleaned.startsWith("+")) {
    cleaned = cleaned.slice(1);
  }

  if (cleaned.startsWith("00")) {
    cleaned = cleaned.slice(2);
  }

  cleaned = cleaned.replace(/\D/g, "");

  if (cleaned.startsWith("39") && cleaned.length >= 11 && cleaned.length <= 13) {
    return cleaned;
  }

  if (cleaned.startsWith("3") && cleaned.length >= 9 && cleaned.length <= 10) {
    return `39${cleaned}`;
  }

  if (cleaned.startsWith("0") && cleaned.length >= 8 && cleaned.length <= 11) {
    return `39${cleaned}`;
  }

  return null;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const normalized = normalizeItalianPhoneForWhatsApp(phone);
  if (!normalized) {
    throw new Error("Numero WhatsApp non valido");
  }

  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function detectManualPhoneFromMessage(message: string): string | null {
  const matches = String(message || "").match(
    /(?:\+39|0039|39)?[\s.-]*(?:3\d{2}|0\d{1,4})[\s.-]*\d{2,4}[\s.-]*\d{3,4}/g,
  );

  if (!matches?.length) return null;

  for (const match of matches) {
    const normalized = normalizeItalianPhoneForWhatsApp(match);
    if (normalized) return normalized;
  }

  return null;
}

function extractRecipientHint(
  message: string,
  recipientKind: WhatsAppRecipientKind,
): string {
  const normalized = normalizeSearchText(message);

  const wordsToRemove = [
    "manda",
    "mandala",
    "mandalo",
    "mandamela",
    "mandamelo",
    "invia",
    "inviala",
    "invialo",
    "whatsapp",
    "su whatsapp",
    "al",
    "alla",
    "allo",
    "a",
    "per",
    "il",
    "la",
    "lo",
    "cliente",
    "ospite",
    "responsabile",
    "sala",
    "manager",
    "proprietario",
    "titolare",
    "staff",
    "squadra",
    "numero",
    "manuale",
  ];

  let hint = normalized;

  for (const word of wordsToRemove) {
    hint = hint.replace(new RegExp(`\\b${word}\\b`, "g"), " ");
  }

  hint = hint.replace(/\s+/g, " ").trim();

  if (!hint && recipientKind === "customer") return "";
  if (!hint && recipientKind === "manual") return "";
  if (!hint && recipientKind === "manager") return "responsabile manager direttore";
  if (!hint && recipientKind === "owner") return "proprietario titolare owner";
  if (!hint && recipientKind === "staff") return "staff squadra personale";

  return hint;
}

function candidateMatchesHint(
  candidate: WhatsAppRecipientCandidate,
  hint: string,
): boolean {
  const normalizedHint = normalizeSearchText(hint);
  if (!normalizedHint) return true;

  const haystack = normalizeSearchText(
    [candidate.label, candidate.subtitle, candidate.kind, candidate.source]
      .filter(Boolean)
      .join(" "),
  );

  return normalizedHint
    .split(" ")
    .filter(Boolean)
    .every((part) => haystack.includes(part));
}

function roleMatchesRecipientKind(
  role: unknown,
  recipientKind: WhatsAppRecipientKind,
): boolean {
  const value = normalizeSearchText(role);

  if (recipientKind === "owner") {
    return (
      value.includes("owner") ||
      value.includes("proprietario") ||
      value.includes("titolare") ||
      value.includes("direzione")
    );
  }

  if (recipientKind === "manager") {
    return (
      value.includes("manager") ||
      value.includes("responsabile") ||
      value.includes("direttore") ||
      value.includes("direzione") ||
      value.includes("maitre") ||
      value.includes("caposala") ||
      value.includes("owner") ||
      value.includes("proprietario") ||
      value.includes("titolare")
    );
  }

  if (recipientKind === "staff") {
    return (
      value.includes("staff") ||
      value.includes("sala") ||
      value.includes("bar") ||
      value.includes("cucina") ||
      value.includes("cameriere") ||
      value.includes("personale") ||
      value.includes("manager") ||
      value.includes("responsabile")
    );
  }

  return false;
}

function cleanNamePart(input: unknown, max = 80): string {
  const value = safeText(input, max);
  if (!value) return "";

  const normalized = value.trim();
  if (
    normalized === "—" ||
    normalized === "-" ||
    normalized.toLowerCase() === "null" ||
    normalized.toLowerCase() === "undefined"
  ) {
    return "";
  }

  return normalized;
}

function customerLabel(row: any): string {
  const fullName = cleanNamePart(row?.full_name, 120);
  if (fullName) return fullName;

  const first = cleanNamePart(row?.first_name || row?.name, 80);
  const last = cleanNamePart(row?.last_name || row?.surname, 80);
  const merged = [first, last].filter(Boolean).join(" ").trim();

  return merged || "Cliente";
}

function teamLabel(row: any): string {
  return safeText(row?.full_name || row?.name || row?.email || "Contatto team", 120);
}

function candidateKindBadge(candidate: WhatsAppRecipientCandidate): string {
  if (candidate.kind === "customer") return "Cliente";
  if (candidate.kind === "manager") return "Sala";
  if (candidate.kind === "owner") return "Direzione";
  if (candidate.kind === "staff" || candidate.kind === "team") return "Staff";
  if (candidate.kind === "table") return "Tavolo";
  if (candidate.kind === "manual") return "Manuale";

  return "Contatto";
}

function candidateActionLabel(candidate: WhatsAppRecipientCandidate): string {
  if (candidate.kind === "customer") return "Scrivi";
  if (candidate.kind === "manager") return "Scrivi";
  if (candidate.kind === "owner") return "Scrivi";
  if (candidate.kind === "staff" || candidate.kind === "team") return "Scrivi";

  return "Usa";
}

function maskedPhoneForDisplay(phone: unknown): string {
  const clean = String(phone || "").replace(/\D/g, "");
  if (!clean) return "";

  const withoutPrefix =
    clean.startsWith("39") && clean.length > 10 ? clean.slice(2) : clean;

  if (withoutPrefix.length <= 5) return withoutPrefix;

  return `${withoutPrefix.slice(0, 3)}…${withoutPrefix.slice(-3)}`;
}

function contactSubtitle(candidate: WhatsAppRecipientCandidate): string {
  const parts = [
    safeText(candidate.subtitle, 90),
    maskedPhoneForDisplay(candidate.phone),
  ].filter(Boolean);

  return parts.join(" · ");
}

export function buildWhatsAppContactCandidateChoiceCard(
  candidates: WhatsAppRecipientCandidate[],
): AssistantChoiceCard | null {
  const safeCandidates = Array.isArray(candidates)
    ? candidates
        .filter((candidate) => candidate && candidate.phone && candidate.label)
        .slice(0, 8)
    : [];

  if (!safeCandidates.length) return null;

  return buildAssistantChoiceCard({
    title: "Quale contatto uso?",
    subtitle:
      "Ho trovato più contatti compatibili. Scegli quello giusto e preparo WhatsApp.",
    options: safeCandidates.map((candidate, index) => ({
      label: candidate.label || `Contatto ${index + 1}`,
      subtitle: contactSubtitle(candidate),
      badge: candidateKindBadge(candidate),
      quickReply: String(index + 1),
      actionLabel: candidateActionLabel(candidate),
      tone: index === 0 && candidate.confidence === "high" ? "positive" : "default",
    })),
  });
}

async function searchCustomers(args: {
  db: SB | null;
  restaurantId?: string | null;
  hint: string;
}): Promise<WhatsAppRecipientCandidate[]> {
  const { db, restaurantId, hint } = args;
  if (!db || !restaurantId) return [];

  const normalizedHint = normalizeSearchText(hint);
  if (!normalizedHint || normalizedHint.length < 2) return [];

  const selectColumns = [
    "id",
    "restaurant_id",
    "phone",
    "email",
    "name",
    "surname",
    "first_name",
    "last_name",
    "full_name",
  ].join(",");

  const filters = [
    ["full_name", normalizedHint],
    ["name", normalizedHint],
    ["surname", normalizedHint],
    ["first_name", normalizedHint],
    ["last_name", normalizedHint],
    ["phone", normalizedHint],
  ] as const;

  const results: WhatsAppRecipientCandidate[] = [];

  for (const [column, value] of filters) {
    const { data, error } = await db
      .from("customers")
      .select(selectColumns)
      .eq("restaurant_id", restaurantId)
      .ilike(column, `%${value}%`)
      .not("phone", "is", null)
      .limit(8);

    if (error || !Array.isArray(data)) continue;

    for (const row of data) {
      const phone = normalizeItalianPhoneForWhatsApp(row?.phone);
      if (!phone) continue;

      const label = customerLabel(row);
      results.push({
        id: String(row.id || `customer_${phone}`),
        kind: "customer",
        label,
        subtitle: row?.email ? safeText(row.email, 120) : "Cliente",
        phone,
        confidence: "high",
        source: "customers",
      });
    }

    if (results.length >= 8) break;
  }

  return uniqueByPhoneAndLabel(results).slice(0, 8);
}

async function searchTeamMembers(args: {
  db: SB | null;
  restaurantId?: string | null;
  hint: string;
  recipientKind: WhatsAppRecipientKind;
}): Promise<WhatsAppRecipientCandidate[]> {
  const { db, restaurantId, hint, recipientKind } = args;
  if (!db || !restaurantId) return [];

  const selectColumns = [
    "id",
    "restaurant_id",
    "full_name",
    "name",
    "email",
    "phone",
    "role",
  ].join(",");

  const { data, error } = await db
    .from("restaurant_members")
    .select(selectColumns)
    .eq("restaurant_id", restaurantId)
    .limit(20);

  if (error || !Array.isArray(data)) return [];

  const normalizedHint = normalizeSearchText(hint);

  const mapped = data.flatMap((row: any): WhatsAppRecipientCandidate[] => {
    const phone = normalizeItalianPhoneForWhatsApp(row?.phone);
    if (!phone) return [];

    const label = teamLabel(row);
    const role = safeText(row?.role, 80);
    const kind: WhatsAppRecipientCandidate["kind"] =
      recipientKind === "owner"
        ? "owner"
        : recipientKind === "manager"
          ? "manager"
          : "staff";

    const candidate: WhatsAppRecipientCandidate = {
      id: String(row.id || `team_${phone}`),
      kind,
      label,
      subtitle: role || "Team",
      phone,
      confidence: roleMatchesRecipientKind(role, recipientKind) ? "high" : "medium",
      source: "team",
    };

    const matchesRole = roleMatchesRecipientKind(role, recipientKind);
    const matchesName = normalizedHint
      ? candidateMatchesHint(candidate, normalizedHint)
      : true;

    if (
      recipientKind === "manager" ||
      recipientKind === "owner" ||
      recipientKind === "staff"
    ) {
      if (matchesRole || matchesName) return [candidate];
      return [];
    }

    return matchesName ? [candidate] : [];
  });

  return uniqueByPhoneAndLabel(mapped)
    .sort((a, b) => {
      const score = (c: WhatsAppRecipientCandidate) =>
        c.confidence === "high" ? 0 : c.confidence === "medium" ? 1 : 2;
      return score(a) - score(b);
    })
    .slice(0, 8);
}

export function resolveSelectionFromMessage(
  message: string,
  candidates?: WhatsAppRecipientCandidate[] | null,
): WhatsAppRecipientCandidate | null {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;

  const trimmed = String(message || "").trim();
  const numeric = trimmed.match(/^(\d{1,2})$/);

  if (numeric) {
    const index = Number(numeric[1]) - 1;
    return candidates[index] || null;
  }

  const normalized = normalizeSearchText(trimmed);
  if (!normalized) return null;

  const exact = candidates.find(
    (candidate) => normalizeSearchText(candidate.label) === normalized,
  );
  if (exact) return exact;

  const partial = candidates.find((candidate) =>
    normalizeSearchText(candidate.label).includes(normalized),
  );

  return partial || null;
}

export function buildWhatsAppCandidateSelectionAnswer(
  candidates: WhatsAppRecipientCandidate[],
): string {
  const lines = [
    "Ho trovato più contatti.",
    "",
    "Scegli quello giusto:",
    "",
    ...candidates.map((candidate, index) => {
      const subtitle = candidate.subtitle ? ` · ${candidate.subtitle}` : "";
      return `${index + 1}. ${candidate.label}${subtitle}`;
    }),
    "",
    "Rispondimi con il numero della scelta, oppure scrivi il nome preciso.",
  ];

  return lines.join("\n");
}

export function buildWhatsAppOpenAnswer(candidate: WhatsAppRecipientCandidate): string {
  return [
    `Ho trovato ${candidate.label}.`,
    "",
    "Preparo WhatsApp con il messaggio già pronto. Controlla e invia quando vuoi.",
  ].join("\n");
}

function buildNotFoundAnswer(recipientKind: WhatsAppRecipientKind): string {
  if (recipientKind === "manual") {
    return "Scrivimi direttamente il numero e preparo WhatsApp con il messaggio già pronto.";
  }

  if (recipientKind === "customer") {
    return "Non ho trovato un cliente con un numero sicuro. Scrivimi il nome esatto oppure direttamente il numero.";
  }

  return "Non ho trovato un contatto sicuro. Scrivimi il nome esatto oppure direttamente il numero.";
}

export async function resolveWhatsAppRecipientCandidates(
  input: ResolveWhatsAppRecipientCandidatesInput,
): Promise<ResolveWhatsAppRecipientCandidatesResult> {
  const {
    db,
    message,
    recipientKind,
    restaurantId,
    pendingMessage,
    previousCandidates,
  } = input;

  const selectedCandidate = resolveSelectionFromMessage(message, previousCandidates);
  if (selectedCandidate?.phone) {
    const whatsappUrl = buildWhatsAppUrl(selectedCandidate.phone, pendingMessage.text);

    return {
      status: "open",
      answer: buildWhatsAppOpenAnswer(selectedCandidate),
      candidate: selectedCandidate,
      whatsappUrl,
      candidates: previousCandidates || undefined,
    };
  }

  const manualPhone = detectManualPhoneFromMessage(message);
  if (manualPhone) {
    const candidate: WhatsAppRecipientCandidate = {
      id: `manual_${manualPhone}`,
      kind: "manual",
      label: manualPhone,
      subtitle: "Numero inserito a mano",
      phone: manualPhone,
      confidence: "high",
      source: "manual",
    };

    return {
      status: "open",
      answer: "Perfetto, preparo WhatsApp con questo numero.",
      candidate,
      whatsappUrl: buildWhatsAppUrl(manualPhone, pendingMessage.text),
    };
  }

  const hint = extractRecipientHint(message, recipientKind);

  let candidates: WhatsAppRecipientCandidate[] = [];

  if (recipientKind === "customer") {
    candidates = await searchCustomers({ db, restaurantId, hint });
  } else if (
    recipientKind === "manager" ||
    recipientKind === "owner" ||
    recipientKind === "staff"
  ) {
    candidates = await searchTeamMembers({
      db,
      restaurantId,
      hint,
      recipientKind,
    });
  }

  candidates = uniqueByPhoneAndLabel(candidates).filter(
    (candidate) => candidate.confidence === "high" || candidate.confidence === "medium",
  );

  if (candidates.length === 1 && candidates[0].confidence === "high") {
    const candidate = candidates[0];

    return {
      status: "open",
      answer: buildWhatsAppOpenAnswer(candidate),
      candidate,
      whatsappUrl: buildWhatsAppUrl(candidate.phone, pendingMessage.text),
      candidates,
    };
  }

  if (candidates.length > 0) {
    return {
      status: "candidates",
      answer: buildWhatsAppCandidateSelectionAnswer(candidates),
      candidates,
      assistantChoiceCard: buildWhatsAppContactCandidateChoiceCard(candidates),
    };
  }

  return {
    status: "not_found",
    answer: buildNotFoundAnswer(recipientKind),
  };
}