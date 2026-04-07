import type { AssistantUiContext } from "./assistant_nora_prompt";

export type GuidanceDistressIntentKind =
  | "help_seeking"
  | "distress_guidance"
  | "guided_start_request";

export type GuidanceDistressIntent = {
  detected: boolean;
  kind: GuidanceDistressIntentKind | null;
  reason: string;
};

function normalizeGuidanceText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normUi(value?: string | null) {
  return String(value || "").trim().toLowerCase();
}

export function detectGuidanceDistressIntent(
  userMessage: string,
): GuidanceDistressIntent {
  const text = normalizeGuidanceText(userMessage);

  if (!text) {
    return {
      detected: false,
      kind: null,
      reason: "empty_message",
    };
  }

  if (
    [
      /\bsono incasinat[oa]\b/,
      /\bsono nel casino\b/,
      /\bnon ci sto capendo niente\b/,
      /\bnon ci sto dietro\b/,
      /\bsto scoppiando\b/,
      /\bsono sommerso\b/,
      /\bsono in confusione\b/,
      /\bsono nel caos\b/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      detected: true,
      kind: "distress_guidance",
      reason: "distress_signal_detected",
    };
  }

  if (
    [
      /\bguidami tu\b/,
      /\bdimmi tu da dove partire\b/,
      /\bda dove parto\b/,
      /\bcome mi muovo\b/,
      /\bcome mi conviene partire\b/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      detected: true,
      kind: "guided_start_request",
      reason: "guided_start_request_detected",
    };
  }

  if (
    [
      /^\s*mi aiuti\??\s*$/,
      /^\s*aiutami\??\s*$/,
      /^\s*dammi una mano\??\s*$/,
    ].some((pattern) => pattern.test(text))
  ) {
    return {
      detected: true,
      kind: "help_seeking",
      reason: "short_help_request_detected",
    };
  }

  return {
    detected: false,
    kind: null,
    reason: "no_guidance_distress_signal",
  };
}

export function shouldOverrideDocsForGuidanceDistress(args: {
  userMessage: string;
  hasDocsContext?: boolean;
}) {
  const detected = detectGuidanceDistressIntent(args.userMessage);

  return (
    detected.detected &&
    (!!args.hasDocsContext || detected.kind === "distress_guidance")
  );
}

export function buildGuidanceDistressStarter(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
}) {
  const detected = detectGuidanceDistressIntent(args.userMessage);
  const text = normalizeGuidanceText(args.userMessage);
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);

  const onCockpit =
    pageKey === "cockpit_live" ||
    moduleKey === "cockpit_live" ||
    pathname.includes("/cockpit-live");

  const onServiceStart =
    pageKey === "service_start" ||
    moduleKey === "service_start" ||
    pathname.includes("/service/start");

  const onReservations =
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni");
  const hasReservationFocus =
    /\bprenot|cliente|annull|modific|tavol\b/.test(text);

  if (!detected.detected) return null;

  if (onReservations && hasReservationFocus) {
    return {
      answer:
        "Va bene, ci penso io a metterti ordine. Partiamo da una cosa sola: dimmi se stiamo parlando di nuova prenotazione, modifica o annullo.",
      reason: detected.reason,
    };
  }

  if (onServiceStart) {
    return {
      answer:
        "Va bene, andiamo in ordine. Parti da un controllo solo: guarda se squadra e punti scoperti sono allineati, poi mi dici dove vedi il buco più pesante.",
      reason: detected.reason,
    };
  }

  if (onCockpit) {
    return {
      answer:
        "Va bene, ti guido io. Parti dal primo punto che pesa davvero: controlla subito area sotto pressione e criticità aperte, poi lavoriamo su quella più stretta.",
      reason: detected.reason,
    };
  }

  if (detected.kind === "distress_guidance") {
    return {
      answer:
        "Va bene, andiamo in ordine. Partiamo da una cosa sola: dimmi qual è il punto che ti sta stringendo di più adesso tra prenotazioni, squadra, servizio o altro blocco operativo.",
      reason: detected.reason,
    };
  }

  if (detected.kind === "guided_start_request") {
    return {
      answer:
        "Partiamo dal punto che ti fa perdere mano per primo. Dimmi solo se vuoi partire da prenotazioni, squadra, servizio o altro blocco operativo.",
      reason: detected.reason,
    };
  }

  return {
    answer:
      "Sì, ti aiuto. Dimmi solo da quale punto vuoi che partiamo: prenotazioni, squadra, servizio o altro blocco operativo.",
    reason: detected.reason,
  };
}
