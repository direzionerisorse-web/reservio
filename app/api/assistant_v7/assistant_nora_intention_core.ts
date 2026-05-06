import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraIntentionCoreKind =
  | "operational_advice"
  | "regulated_guidance"
  | "food_cost"
  | "source_research"
  | "system_action"
  | "repair"
  | "unknown";

export type NoraIntentionCoreDomain =
  | "hospitality_service"
  | "restaurant_operations"
  | "food_cost_menu"
  | "labor_ccnl"
  | "haccp_food_safety"
  | "privacy_legal"
  | "public_exercise_compliance"
  | "customers"
  | "reservations"
  | "staff"
  | "wepax_system"
  | "general";

export type NoraIntentionCoreDecision = {
  detected: boolean;
  kind: NoraIntentionCoreKind;
  domain: NoraIntentionCoreDomain;
  goalLabel: string;
  sourceUserMessage: string;
  shouldReachModel: boolean;
  shouldProtectFromLocalDetours: boolean;
  needsSources: boolean;
  regulated: boolean;
  missingSlots: string[];
  nextAction: string;
  reason: string;
  promptBlock: string;
};

function normalizeIntentionCoreText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function inferDomain(text: string): NoraIntentionCoreDomain {
  if (
    hasAny(text, [
      /\bfood cost\b/,
      /\bmargine\b/,
      /\bricett[ae]\b/,
      /\bgrammatur[ae]\b/,
      /\bprezzo vendita\b/,
      /\bmenu engineering\b/,
    ])
  ) {
    return "food_cost_menu";
  }
  if (
    hasAny(text, [
      /\bccnl\b/,
      /\bcontratt[oi]\b/,
      /\binps\b/,
      /\binail\b/,
      /\bferie\b/,
      /\bmalattia\b/,
      /\btfr\b/,
      /\bpreavviso\b/,
      /\bpubblici esercizi\b/,
    ])
  ) {
    return "labor_ccnl";
  }
  if (
    hasAny(text, [
      /\bhaccp\b/,
      /\ballergen[ei]\b/,
      /\basl\b/,
      /\bnas\b/,
      /\bsicurezza alimentare\b/,
      /\bscadenz[ae]\b/,
      /\btracciabilita\b/,
      /\bsanificazion[ei]\b/,
    ])
  ) {
    return "haccp_food_safety";
  }
  if (
    hasAny(text, [
      /\bprivacy\b/,
      /\bgdpr\b/,
      /\bgarante\b/,
      /\bconsenso\b/,
      /\bdati personali\b/,
    ])
  ) {
    return "privacy_legal";
  }
  if (
    hasAny(text, [
      /\badempiment[oi]\b/,
      /\bnormativ[ae]\b/,
      /\blicenz[ae]\b/,
      /\bscia\b/,
      /\bsiae\b/,
      /\bpubblico esercizio\b/,
      /\bpubblici esercizi\b/,
    ])
  ) {
    return "public_exercise_compliance";
  }
  if (
    hasAny(text, [
      /\brubrica\b/,
      /\bclient[ei]\b/,
      /\bwhatsapp\b/,
      /\bcontatt[oi]\b/,
    ])
  ) {
    return "customers";
  }
  if (
    hasAny(text, [
      /\bprenotazion[ei]\b/,
      /\bcalendario\b/,
      /\btavol[oi]\b/,
      /\bcheck in\b/,
    ])
  ) {
    return "reservations";
  }
  if (
    hasAny(text, [
      /\bstaff\b/,
      /\bsquadra\b/,
      /\bturn[oi]\b/,
      /\bdipendent[ei]\b/,
      /\bcamerier[ei]\b/,
    ])
  ) {
    return "staff";
  }
  if (
    hasAny(text, [
      /\baccoglienza\b/,
      /\bsala\b/,
      /\bservizio\b/,
      /\breclam[oi]\b/,
      /\brecension[ei]\b/,
      /\bhospitality\b/,
      /\bbon ton\b/,
    ])
  ) {
    return "hospitality_service";
  }
  if (
    hasAny(text, [
      /\bwepax\b/,
      /\bimpostazioni\b/,
      /\bsetup\b/,
      /\bmodulo\b/,
      /\bsistema\b/,
    ])
  ) {
    return "wepax_system";
  }
  if (
    hasAny(text, [
      /\bristorante\b/,
      /\blocale\b/,
      /\bcucina\b/,
      /\bbar\b/,
      /\bpizzeria\b/,
    ])
  ) {
    return "restaurant_operations";
  }
  return "general";
}

function inferKind(args: {
  text: string;
  domain: NoraIntentionCoreDomain;
}): NoraIntentionCoreKind {
  const { text, domain } = args;

  if (
    hasAny(text, [
      /\bnon hai capito\b/,
      /\bnon intendevo\b/,
      /\bnon sto\b/,
      /\bhai sbagliato\b/,
      /\bte l ho detto\b/,
    ])
  ) {
    return "repair";
  }
  if (
    hasAny(text, [
      /\bfonte\b/,
      /\bfonti\b/,
      /\bricerca\b/,
      /\bcerca online\b/,
      /\bdal web\b/,
      /\bsul web\b/,
      /\baggiornat[oa]\b/,
      /\bverifica\b/,
    ])
  ) {
    return "source_research";
  }
  if (domain === "food_cost_menu") return "food_cost";
  if (
    domain === "labor_ccnl" ||
    domain === "haccp_food_safety" ||
    domain === "privacy_legal" ||
    domain === "public_exercise_compliance"
  ) {
    return "regulated_guidance";
  }
  if (
    domain === "customers" ||
    domain === "reservations" ||
    domain === "staff" ||
    domain === "wepax_system"
  ) {
    if (
      hasAny(text, [
        /\bapri\b/,
        /\baprimi\b/,
        /\bprendi\b/,
        /\bcerca\b/,
        /\bcrea\b/,
        /\bprepara\b/,
        /\bfai\b/,
        /\bmetti\b/,
        /\bsalva\b/,
      ])
    ) {
      return "system_action";
    }
  }
  if (
    hasAny(text, [
      /\bidee\b/,
      /\bconsigl[io]\b/,
      /\bmigliorare\b/,
      /\bcome\b/,
      /\bchecklist\b/,
      /\bprocedura\b/,
      /\bpiano\b/,
      /\bstrategia\b/,
      /\bstandard\b/,
    ])
  ) {
    return "operational_advice";
  }
  return "unknown";
}

function buildGoalLabel(args: {
  kind: NoraIntentionCoreKind;
  domain: NoraIntentionCoreDomain;
  userMessage: string;
}) {
  const message = args.userMessage.replace(/\s+/g, " ").trim();
  if (args.kind === "food_cost") return "calcolare o impostare food cost e margini";
  if (args.kind === "regulated_guidance") return "capire regole e adempimenti del ristorante";
  if (args.kind === "source_research") return "cercare fonti e riferimenti affidabili";
  if (args.kind === "system_action") return "fare un'azione dentro WePAX";
  if (args.kind === "repair") return "correggere la direzione della risposta";
  if (args.kind === "operational_advice") return "costruire una risposta operativa utile";
  return message.slice(0, 160) || `capire richiesta ${args.domain}`;
}

function buildPromptBlock(decision: Omit<NoraIntentionCoreDecision, "promptBlock">) {
  if (!decision.detected) return "";

  return [
    "NORA_INTENTION_CORE_V1",
    `- Obiettivo vivo: ${decision.goalLabel}`,
    `- Tipo intenzione: ${decision.kind}`,
    `- Dominio: ${decision.domain}`,
    decision.needsSources ? "- Fonti: servono fonti o verifica esterna quando disponibili." : "",
    decision.regulated ? "- Tema regolato: resta prudente, separa dati WePAX, fonti esterne e conferma professionale." : "",
    decision.missingSlots.length ? `- Dati mancanti: ${decision.missingSlots.join(", ")}` : "",
    `- Prossima mossa: ${decision.nextAction}`,
    "- Regola: rispondi all'intenzione prima della pagina aperta.",
    "- Non aprire menu astratti se puoi gia dare una prima risposta utile.",
    "- Fai una sola domanda finale solo se manca un dato bloccante.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildNoraIntentionCoreDecision(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  uiContext?: AssistantUiContext | null;
}): NoraIntentionCoreDecision {
  const text = normalizeIntentionCoreText(args.userMessage);
  const previousText = normalizeIntentionCoreText(args.previousUserMessage);
  const combined = [text, previousText].filter(Boolean).join(" ");
  const domain = inferDomain(combined || text);
  const kind = inferKind({ text, domain });
  const detected = kind !== "unknown";
  const regulated =
    domain === "labor_ccnl" ||
    domain === "haccp_food_safety" ||
    domain === "privacy_legal" ||
    domain === "public_exercise_compliance";
  const needsSources =
    kind === "source_research" ||
    regulated ||
    hasAny(text, [
      /\baggiornat[oa]\b/,
      /\bfonti\b/,
      /\bverifica\b/,
      /\bweb\b/,
      /\bonline\b/,
    ]);
  const shouldReachModel =
    detected &&
    (kind === "operational_advice" ||
      kind === "regulated_guidance" ||
      kind === "food_cost" ||
      kind === "source_research" ||
      kind === "repair");
  const shouldProtectFromLocalDetours =
    detected &&
    (shouldReachModel || kind === "system_action" || kind === "repair");
  const missingSlots =
    kind === "food_cost" &&
    !hasAny(text, [
      /\b\d+([,.]\d+)?\b/,
      /\bgramm/i,
      /\bkg\b/,
      /\bprezzo\b/,
      /\bcosto\b/,
    ])
      ? ["ingredienti, grammature, costi o prezzo vendita"]
      : [];
  const nextAction = missingSlots.length
    ? "dare una prima struttura e chiedere il dato bloccante"
    : needsSources
      ? "rispondere con prudenza e usare fonti quando disponibili"
      : "rispondere subito in modo operativo";
  const decisionWithoutPrompt = {
    detected,
    kind,
    domain,
    goalLabel: buildGoalLabel({
      kind,
      domain,
      userMessage: args.userMessage,
    }),
    sourceUserMessage: args.userMessage,
    shouldReachModel,
    shouldProtectFromLocalDetours,
    needsSources,
    regulated,
    missingSlots,
    nextAction,
    reason: detected ? `intention_${kind}_${domain}` : "no_intention_detected",
  };

  return {
    ...decisionWithoutPrompt,
    promptBlock: buildPromptBlock(decisionWithoutPrompt),
  };
}
