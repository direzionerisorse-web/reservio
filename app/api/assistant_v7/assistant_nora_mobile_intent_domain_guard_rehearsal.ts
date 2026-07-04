import { parseUserMessageHeuristics } from "./2_nlp_and_parsing";
import {
  buildMobileReservationIntakeReply,
  buildMobileStaffPresenceIntakeReply,
  buildReservationContextAction,
  isMobileNoraContext,
  isMobileStaffPresenceRequest,
} from "./assistant_operational_router";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraMobileIntentDomainGuardRehearsalVerdict = "pass" | "warning";

export type NoraMobileIntentDomainGuardRehearsal = {
  shouldUse: boolean;
  version: "N.mobile.intent_domain_guard.rehearsal.2";
  verdict: NoraMobileIntentDomainGuardRehearsalVerdict;
  checkedCases: string[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type Case = {
  key: string;
  message: string;
  mustContain: string[];
  mustNotContain: string[];
};

const MOBILE_NORA_CONTEXT: AssistantUiContext = {
  pathname: "/admin/mobile/nora",
  pageKey: "mobile_nora",
  moduleKey: "mobile",
  source: "mobile_nora",
  inputMode: "text",
};

const MOBILE_NORA_CONTEXT_WITHOUT_SOURCE: AssistantUiContext = {
  pathname: "/admin/mobile/nora",
  pageKey: "mobile_nora",
  moduleKey: "mobile",
  source: "unknown",
  inputMode: "text",
};

const CASES: Case[] = [
  {
    key: "reservation_name_date_free_text",
    message: "aggiungi prenotazione Rossi oggi",
    mustContain: [
      "Rossi",
      "data: oggi",
      "Da telefono non la salvo al buio",
      "A che ora e per quante persone?",
    ],
    mustNotContain: [
      "partiamo subito sulla richiesta",
      "Per completare la prenotazione mi mancano",
      "presenza staff",
    ],
  },
  {
    key: "name_time_missing_pax",
    message: "aggiungi Marta oggi alle 20",
    mustContain: ["Marta", "ora:", "Per quante persone?"],
    mustNotContain: ["partiamo subito sulla richiesta"],
  },
  {
    key: "complete_base_needs_phone",
    message: "prenota Luca oggi alle 20 per 4 persone",
    mustContain: ["Luca", "Mi dai il telefono"],
    mustNotContain: ["partiamo subito sulla richiesta"],
  },
];

const STAFF_CASES: Case[] = [
  {
    key: "william_present_today_is_staff",
    message: "mi aggiungi william presente oggi",
    mustContain: [
      "presenza staff",
      "William",
      "giorno: oggi",
      "Da telefono non la salvo al buio",
      "ruolo e fascia",
    ],
    mustNotContain: [
      "nuova prenotazione",
      "coperti",
      "Mi dai il telefono",
      "A che ora e per quante persone?",
    ],
  },
  {
    key: "william_present_today_after_date_with_hours",
    message: "mi segni presente oggi william, dalle 17 alle 02",
    mustContain: [
      "presenza staff",
      "William",
      "giorno: oggi",
      "fascia: 17:00-02:00",
      "ruolo/reparto",
    ],
    mustNotContain: [
      "nuova prenotazione",
      "coperti",
      "Mi dai il telefono",
      "A che ora e per quante persone?",
    ],
  },
  {
    key: "william_director_present_tomorrow",
    message: "segna william direttore presente domani",
    mustContain: [
      "presenza staff",
      "William",
      "giorno: domani",
      "ruolo: direttore",
      "fascia",
    ],
    mustNotContain: ["nuova prenotazione", "coperti", "Mi dai il telefono"],
  },
];

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function buildNoraMobileIntentDomainGuardRehearsal(): NoraMobileIntentDomainGuardRehearsal {
  const warnings: string[] = [];

  if (!isMobileNoraContext(MOBILE_NORA_CONTEXT_WITHOUT_SOURCE)) {
    warnings.push("mobile_nora_context_without_source_not_detected");
  }

  for (const item of CASES) {
    const parsed = parseUserMessageHeuristics(item.message);
    const reply = buildMobileReservationIntakeReply({
      parsed,
      userMessage: item.message,
      uiContext: MOBILE_NORA_CONTEXT,
    });
    const action = buildReservationContextAction(MOBILE_NORA_CONTEXT);
    const answer = normalizeText(reply.answer);

    for (const expected of item.mustContain) {
      if (!answer.includes(normalizeText(expected))) {
        warnings.push(`${item.key}:missing_${expected}`);
      }
    }

    for (const forbidden of item.mustNotContain) {
      if (answer.includes(normalizeText(forbidden))) {
        warnings.push(`${item.key}:forbidden_${forbidden}`);
      }
    }

    if (action.type !== "none") {
      warnings.push(`${item.key}:mobile_should_not_open_desktop_reservation_form`);
    }

    if (!reply.meta?.mobileReservationIntake) {
      warnings.push(`${item.key}:meta_missing_mobile_intake`);
    }
  }

  for (const item of STAFF_CASES) {
    const parsed = parseUserMessageHeuristics(item.message);
    if (!isMobileStaffPresenceRequest(item.message)) {
      warnings.push(`${item.key}:staff_presence_not_detected`);
    }
    const reply = buildMobileStaffPresenceIntakeReply({
      parsed,
      userMessage: item.message,
      uiContext: MOBILE_NORA_CONTEXT,
    });
    const answer = normalizeText(reply.answer);

    for (const expected of item.mustContain) {
      if (!answer.includes(normalizeText(expected))) {
        warnings.push(`${item.key}:missing_${expected}`);
      }
    }

    for (const forbidden of item.mustNotContain) {
      if (answer.includes(normalizeText(forbidden))) {
        warnings.push(`${item.key}:forbidden_${forbidden}`);
      }
    }

    if (!reply.meta?.mobileStaffPresenceIntake) {
      warnings.push(`${item.key}:meta_missing_mobile_staff_presence`);
    }
  }

  const verdict: NoraMobileIntentDomainGuardRehearsalVerdict = warnings.length
    ? "warning"
    : "pass";
  const summary =
    verdict === "pass"
      ? "mobile_intent_domain_guard_pass"
      : `mobile_intent_domain_guard_warning:${warnings.join(",")}`;

  return {
    shouldUse: true,
    version: "N.mobile.intent_domain_guard.rehearsal.2",
    verdict,
    checkedCases: [
      "mobile_nora_context_without_source",
      ...[...CASES, ...STAFF_CASES].map((item) => item.key),
    ],
    warnings,
    summary,
    promptBlock: [
      "NORA_MOBILE_INTENT_DOMAIN_GUARD_REHEARSAL",
      "- version: N.mobile.intent_domain_guard.rehearsal.2",
      "- Scopo: impedire che Nora Mobile confonda presenza staff e prenotazioni libere, o usi placeholder di salvataggio cieco.",
      "- Da mobile Nora deve distinguere dominio staff/prenotazioni, preparare bozza, usare una sola domanda utile e non aprire form desktop densi.",
      `- verdict: ${verdict}`,
      `- checked_cases: ${["mobile_nora_context_without_source", ...[...CASES, ...STAFF_CASES].map((item) => item.key)].join(", ")}`,
      warnings.length ? `WARNINGS: ${warnings.join(",")}` : "WARNINGS: none",
      `SINTESI: ${summary}`,
    ].join("\n"),
  };
}
