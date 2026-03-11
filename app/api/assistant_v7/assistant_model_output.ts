import { AssistantAction, ReservationDraft } from "./1_core";

export interface ModelPlannedAction {
  type: AssistantAction["type"];
  target?: string;
  payload?: any;
}

export interface ModelPlannedReply {
  answer: string;
  action?: ModelPlannedAction | null;
  reservationDraftPatch?: Partial<ReservationDraft> | null;
  flow?: {
    type: string;
    step?: number;
  } | null;
  meta?: Record<string, any> | null;
}

function stripCodeFences(s: string): string {
  const t = String(s || "").trim();
  if (!t) return "";
  if (t.startsWith("```")) {
    const lines = t.split("\n");
    lines.shift();
    if (lines.length && lines[lines.length - 1].trim().startsWith("```")) {
      lines.pop();
    }
    return lines.join("\n").trim();
  }
  return t;
}

function tryExtractFencedJson(text: string): string | null {
  const re = /```(?:json)?\s*([\s\S]*?)```/gi;

  let m: RegExpExecArray | null;
  let last: string | null = null;

  while ((m = re.exec(text))) {
    const candidate = String(m[1] || "").trim();
    if (candidate) last = candidate;
  }

  return last;
}

function extractJsonFromText(text: string): string | null {
  const t = String(text || "");
  const firstBrace = t.indexOf("{");
  const lastBrace = t.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  return t.slice(firstBrace, lastBrace + 1);
}

function safeJsonParseLoose(raw: string): any | null {
  const s = stripCodeFences(raw);
  if (!s) return null;

  try {
    return JSON.parse(s);
  } catch {}

  const fenced = tryExtractFencedJson(s);

  if (fenced) {
    try {
      return JSON.parse(stripCodeFences(fenced));
    } catch {}
  }

  const extracted = extractJsonFromText(s);

  if (extracted && extracted !== s) {
    try {
      return JSON.parse(stripCodeFences(extracted));
    } catch {}
  }

  return null;
}

function normalizeModelPlannedReply(
  parsed: any,
  fallbackText: string,
): ModelPlannedReply {
  const fallback = String(fallbackText || "").trim();

  const answerMaybe =
    typeof parsed?.answer === "string"
      ? parsed.answer
      : typeof parsed?.text === "string"
        ? parsed.text
        : typeof parsed?.message === "string"
          ? parsed.message
          : "";

  const answer =
    String(answerMaybe || "").trim() ||
    fallback ||
    "Ok. Dimmi cosa vuoi fare: prenotazione, tavoli, calendario o situazione di oggi.";

  const actionRaw = parsed?.action ?? null;

  const action: ModelPlannedAction | null =
    actionRaw && typeof actionRaw === "object"
      ? {
          type: actionRaw.type,
          target: actionRaw.target,
          payload: actionRaw.payload,
        }
      : null;

  const reservationDraftPatch =
    parsed?.reservationDraftPatch && typeof parsed.reservationDraftPatch === "object"
      ? (parsed.reservationDraftPatch as Partial<ReservationDraft>)
      : null;

  const flowRaw = parsed?.flow ?? null;

  const flow =
    flowRaw && typeof flowRaw === "object"
      ? {
          type: String(flowRaw.type || ""),
          step:
            typeof flowRaw.step === "number" && Number.isFinite(flowRaw.step)
              ? Math.max(0, Math.floor(flowRaw.step))
              : undefined,
        }
      : null;

  const meta =
    parsed?.meta && typeof parsed.meta === "object"
      ? (parsed.meta as Record<string, any>)
      : null;

  return {
    answer,
    action,
    reservationDraftPatch,
    flow,
    meta,
  };
}

export function safeParseModelReply(content: string): ModelPlannedReply {
  const raw = String(content || "");
  const parsed = safeJsonParseLoose(raw);

  if (parsed && typeof parsed === "object") {
    const out = normalizeModelPlannedReply(parsed, raw);

    const hadAnswer = typeof (parsed as any).answer === "string";
    const usedFallbackAnswer =
      !hadAnswer && out.answer === String(raw || "").trim();

    const needsWarn = !hadAnswer || usedFallbackAnswer;

    if (needsWarn) {
      out.meta = {
        ...(out.meta || {}),
        parse_warning: "model_reply_missing_or_nonstandard_answer",
      };
    }

    return out;
  }

  const plain = stripCodeFences(raw).trim();

  const out = normalizeModelPlannedReply(null, plain || raw);

  out.meta = {
    ...(out.meta || {}),
    parse_warning: "model_reply_not_json",
  };

  return out;
}

export function normalizeModelAction(
  action: ModelPlannedAction | null | undefined,
): AssistantAction {
  if (!action || !action.type) {
    return { type: "none" };
  }

  const baseType = action.type;

  switch (baseType) {
    case "navigate":
      return { type: "navigate", target: action.target || "dashboard" };

    case "open_new_reservation":
    case "open_tables":
    case "open_calendar":
    case "open_analytics":
      return { type: baseType };

    case "custom":
      return {
        type: "custom",
        target: action.target || "unknown",
        payload: action.payload,
      };

    default:
      return { type: "none" };
  }
}