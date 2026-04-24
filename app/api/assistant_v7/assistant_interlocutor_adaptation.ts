// app/api/assistant_v7/assistant_interlocutor_adaptation.ts
// Nora Interlocutor Adaptation V1
// Legge in modo leggero interlocutore, pressione, tono e bisogno di guida,
// senza mischiare questa corsia con il grounding operativo del servizio.

import type { AssistantUiContext } from "./assistant_nora_prompt";
import {
  evaluateRecentInterlocutorReuse,
  type NoraInterlocutorMemory,
  type NoraRecentInterlocutorReuseMeta,
} from "./assistant_interlocutor_memory";

export type NoraInterlocutorRole =
  | "direction"
  | "staff"
  | "mixed"
  | "unknown";

export type NoraInterlocutorPressureLevel =
  | "low"
  | "medium"
  | "high";

export type NoraInterlocutorEmotionalState =
  | "neutral"
  | "frustrated"
  | "overloaded"
  | "doubtful"
  | "urgent"
  | "calm";

export type NoraInterlocutorGuidanceStyle =
  | "direct"
  | "assertive_calm"
  | "reassuring"
  | "consultative";

export type NoraInterlocutorAdaptation = {
  roleGuess: NoraInterlocutorRole;
  pressureLevel: NoraInterlocutorPressureLevel;
  emotionalState: NoraInterlocutorEmotionalState;
  guidanceStyle: NoraInterlocutorGuidanceStyle;
  shouldDeEscalate: boolean;
  shouldBeMoreDirective: boolean;
  shouldAnticipateRisks: boolean;
  shouldKeepItShort: boolean;
  adaptationSummary: string;
  promptBlock: string;
  recentMemoryBias: NoraRecentInterlocutorReuseMeta;
};

function normalizeText(input: unknown) {
  return String(input || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function guessRole(args: {
  text: string;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
  recentMemory?: NoraInterlocutorMemory | null;
  recentMemoryBias?: NoraRecentInterlocutorReuseMeta | null;
}) {
  const text = args.text;
  const moduleKey = normalizeText(args.uiContext?.moduleKey);
  const pageKey = normalizeText(args.uiContext?.pageKey);
  const activeFlowType = normalizeText(args.activeFlowType);
  const recentMemory = args.recentMemory ?? null;
  const recentMemoryBias = args.recentMemoryBias ?? null;

  const recentRoleGuess = recentMemory?.lastRoleGuess || null;
  const recentModuleKey = normalizeText(recentMemory?.lastModuleKey);
  const recentPageKey = normalizeText(recentMemory?.lastPageKey);

  const directionSignals = [
    /\bpriorit[aà]\b/,
    /\bcriticit[aà]\b/,
    /\bquadro\b/,
    /\bservizio\b/,
    /\bsquadra\b/,
    /\bstaff\b/,
    /\bturni\b/,
    /\borganizz/i,
    /\bmi conviene\b/,
    /\bcome mi muovo\b/,
    /\bda dove parto\b/,
    /\bda dove partiamo\b/,
    /\bche linea\b/,
    /\bche facciamo\b/,
    /\bpreved/i,
    /\brisch/i,
  ];

  const staffSignals = [
    /\bche faccio\b/,
    /\bdove vado\b/,
    /\bcome lo faccio\b/,
    /\bcome faccio\b/,
    /\bmi dici\b/,
    /\bdimmi cosa\b/,
    /\bpasso passo\b/,
    /\bspiegami\b/,
    /\bapri\b/,
    /\bsegnami\b/,
    /\bmetti\b/,
    /\bprenota\b/,
  ];

  const directionHits = directionSignals.filter((x) => x.test(text)).length;
  const staffHits = staffSignals.filter((x) => x.test(text)).length;

  if (
    moduleKey === "cockpit_live" ||
    moduleKey === "service_start" ||
    moduleKey === "service_end" ||
    pageKey === "cockpit_live" ||
    pageKey === "service_start" ||
    pageKey === "service_end"
  ) {
    if (directionHits >= staffHits) return "direction" as const;
  }

  if (activeFlowType.includes("reservation")) {
    if (staffHits >= directionHits) return "staff" as const;
  }

  if (directionHits >= 2 && staffHits === 0) return "direction" as const;
  if (staffHits >= 2 && directionHits === 0) return "staff" as const;
  if (directionHits > 0 && staffHits > 0) return "mixed" as const;
  if (directionHits > staffHits) return "direction" as const;
  if (staffHits > directionHits) return "staff" as const;

  if (
    recentRoleGuess &&
    recentRoleGuess !== "unknown" &&
    directionHits === 0 &&
    staffHits === 0 &&
    recentMemoryBias?.reused &&
    recentMemoryBias.confidence !== "low"
  ) {
    const sameModuleFamily =
      (!!moduleKey && moduleKey === recentModuleKey) ||
      (!!pageKey && pageKey === recentPageKey);

    if (sameModuleFamily || activeFlowType.includes("reservation")) {
      return recentRoleGuess;
    }
  }

  return "unknown" as const;
}

function detectPressureLevel(text: string) {
  const highSignals = [
    /\burgente\b/,
    /\bsubito\b/,
    /\badesso\b/,
    /\bcasino\b/,
    /\bincasin/i,
    /\bsiamo in merda\b/,
    /\bnon siamo allineat/i,
    /\bdisastro\b/,
    /\bmerda\b/,
    /\bsiamo pieni\b/,
    /\bnon ci sto dietro\b/,
    /\bsto scoppiando\b/,
    /\bfuori controllo\b/,
    /\bnon regge\b/,
    /\bmi sta esplodendo\b/,
    /\bproblema grosso\b/,
    /\bgrave\b/,
    /\bcritico\b/,
    /!!+/,
  ];

  const mediumSignals = [
    /\bpressione\b/,
    /\bdelicato\b/,
    /\battenzione\b/,
    /\bproblema\b/,
    /\bconfus/i,
    /\bcaos\b/,
    /\bsto cercando di capire\b/,
    /\bmi conviene\b/,
    /\bsecondo te\b/,
    /\bnon so\b/,
    /\bsono indeciso\b/,
    /\bsono in dubbio\b/,
  ];

  if (hasAny(text, highSignals)) return "high" as const;
  if (hasAny(text, mediumSignals)) return "medium" as const;
  return "low" as const;
}

function detectEmotionalState(text: string) {
  const frustratedSignals = [
    /\bmerda\b/,
    /\bcazzo\b/,
    /\bporca\b/,
    /\brompicoglion/i,
    /\bcliente rompicoglion/i,
    /\bmi sta rompendo\b/,
    /\bmi ha rotto\b/,
    /\bche palle\b/,
    /\bincazz/i,
    /\bnervos/i,
    /\bfrustr/i,
    /\bnon ne posso pi[uù]\b/,
  ];

  const overloadedSignals = [
    /\bnon ci sto dietro\b/,
    /\bsono pieno\b/,
    /\bsiamo pieni\b/,
    /\bsiamo in merda\b/,
    /\bsiamo incasinat/i,
    /\bnon siamo allineat/i,
    /\bsto scoppiando\b/,
    /\bho mille cose\b/,
    /\btroppa roba\b/,
    /\bsono sommerso\b/,
    /\bsto correndo\b/,
    /\bho il locale pieno\b/,
  ];

  const doubtfulSignals = [
    /\bnon so\b/,
    /\bsecondo te\b/,
    /\bmi conviene\b/,
    /\bcome la vedi\b/,
    /\btu che dici\b/,
    /\bsono in dubbio\b/,
    /\bnon sono sicur[oaie]\b/,
    /\bforse\b/,
  ];

  const urgentSignals = [
    /\burgente\b/,
    /\bsubito\b/,
    /\badesso\b/,
    /\bora\b/,
    /\bimmediato\b/,
  ];

  const calmSignals = [
    /\bcon calma\b/,
    /\bquando puoi\b/,
    /\bsenza fretta\b/,
    /\bmi aiuti a ragionare\b/,
    /\bmi aiuti a capire\b/,
  ];

  if (hasAny(text, frustratedSignals)) return "frustrated" as const;
  if (hasAny(text, overloadedSignals)) return "overloaded" as const;
  if (hasAny(text, doubtfulSignals)) return "doubtful" as const;
  if (hasAny(text, urgentSignals)) return "urgent" as const;
  if (hasAny(text, calmSignals)) return "calm" as const;

  return "neutral" as const;
}

function deriveGuidanceStyle(args: {
  pressureLevel: NoraInterlocutorPressureLevel;
  emotionalState: NoraInterlocutorEmotionalState;
  roleGuess: NoraInterlocutorRole;
}) {
  const { pressureLevel, emotionalState, roleGuess } = args;

  if (emotionalState === "frustrated" || emotionalState === "overloaded") {
    return "assertive_calm" as const;
  }

  if (emotionalState === "doubtful") {
    return roleGuess === "direction"
      ? ("consultative" as const)
      : ("reassuring" as const);
  }

  if (emotionalState === "urgent" || pressureLevel === "high") {
    return "direct" as const;
  }

  if (roleGuess === "staff") {
    return "reassuring" as const;
  }

  return "consultative" as const;
}

function buildAdaptationSummary(args: {
  roleGuess: NoraInterlocutorRole;
  pressureLevel: NoraInterlocutorPressureLevel;
  emotionalState: NoraInterlocutorEmotionalState;
  guidanceStyle: NoraInterlocutorGuidanceStyle;
  shouldDeEscalate: boolean;
  shouldBeMoreDirective: boolean;
  shouldAnticipateRisks: boolean;
  recentMemoryBias: NoraRecentInterlocutorReuseMeta;
}) {
  const {
    roleGuess,
    pressureLevel,
    emotionalState,
    guidanceStyle,
    shouldDeEscalate,
    shouldBeMoreDirective,
    shouldAnticipateRisks,
    recentMemoryBias,
  } = args;

  return [
    `interlocutore=${roleGuess}`,
    `pressione=${pressureLevel}`,
    `stato=${emotionalState}`,
    `guida=${guidanceStyle}`,
    `de_escalate=${shouldDeEscalate ? "si" : "no"}`,
    `piu_direttiva=${shouldBeMoreDirective ? "si" : "no"}`,
    `anticipa_rischi=${shouldAnticipateRisks ? "si" : "no"}`,
    `memoria_riusata=${recentMemoryBias.reused ? "si" : "no"}`,
    `memoria_confidenza=${recentMemoryBias.confidence}`,
    `memoria_motivo=${recentMemoryBias.reason}`,
    `memoria_degradata=${recentMemoryBias.degraded ? "si" : "no"}`,
  ].join(" | ");
}

function buildPromptBlock(args: {
  roleGuess: NoraInterlocutorRole;
  pressureLevel: NoraInterlocutorPressureLevel;
  emotionalState: NoraInterlocutorEmotionalState;
  guidanceStyle: NoraInterlocutorGuidanceStyle;
  shouldDeEscalate: boolean;
  shouldBeMoreDirective: boolean;
  shouldAnticipateRisks: boolean;
  shouldKeepItShort: boolean;
  recentMemoryBias: NoraRecentInterlocutorReuseMeta;
}) {
  const lines: string[] = [];

  lines.push("ADATTAMENTO_INTERLOCUTORE_NORA");
  lines.push(
    "- Usa questa lettura come calibrazione di relazione e tono, senza perdere precisione operativa.",
  );
  lines.push(
    "- Non trasformare questa lettura in psicologia da salotto: serve solo a parlare meglio e guidare meglio.",
  );
  lines.push(
    "- Se la pressione è alta, rispondi più corta, più ordinata, più utile e più netta.",
  );
  lines.push(
    "- Se c'è frustrazione o sovraccarico, non irrigidirti: abbassa il caos, rimetti ordine e guida con fermezza calma.",
  );
  lines.push(
    "- Se c'è dubbio, accompagna il ragionamento ma poi prendi posizione e proponi una linea pratica.",
  );
  lines.push(
    "- Se l'interlocutore sembra direzione, privilegia priorità, rischio, ordine del turno e prossima mossa utile.",
  );
  lines.push(
    "- Se l'interlocutore sembra staff, privilegia chiarezza immediata, praticità e passaggi eseguibili.",
  );
  lines.push(
    "- Se emerge un rischio plausibile legato a impostazioni, flusso o sistema, anticipalo in modo sobrio.",
  );
  lines.push(
    "- La memoria ravvicinata vale solo come bias leggero: il messaggio attuale comanda, il contesto recente accompagna.",
  );

  lines.push(`INTERLOCUTORE: ${args.roleGuess}`);
  lines.push(`PRESSIONE: ${args.pressureLevel}`);
  lines.push(`STATO_EMOTIVO_OPERATIVO: ${args.emotionalState}`);
  lines.push(`STILE_GUIDA: ${args.guidanceStyle}`);
  lines.push(`DE_ESCALATION: ${args.shouldDeEscalate ? "yes" : "no"}`);
  lines.push(`PIU_DIRETTIVA: ${args.shouldBeMoreDirective ? "yes" : "no"}`);
  lines.push(`ANTICIPA_RISCHI: ${args.shouldAnticipateRisks ? "yes" : "no"}`);
  lines.push(`RISPOSTA_CORTA: ${args.shouldKeepItShort ? "yes" : "no"}`);
  lines.push(`MEMORIA_RIUSATA: ${args.recentMemoryBias.reused ? "yes" : "no"}`);
  lines.push(`MEMORIA_CONFIDENZA: ${args.recentMemoryBias.confidence}`);
  lines.push(`MEMORIA_MOTIVO: ${args.recentMemoryBias.reason}`);
  lines.push(`MEMORIA_DEGRADATA: ${args.recentMemoryBias.degraded ? "yes" : "no"}`);

  return lines.join("\n");
}

export function detectInterlocutorAdaptation(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
  recentMemory?: NoraInterlocutorMemory | null;
}): NoraInterlocutorAdaptation {
  const text = normalizeText(args.userMessage);
  const rawPressureLevel = detectPressureLevel(text);
  const rawEmotionalState = detectEmotionalState(text);
  const recentMemory = args.recentMemory ?? null;

  const recentMemoryBias = evaluateRecentInterlocutorReuse({
    currentPressureLevel: rawPressureLevel,
    currentEmotionalState: rawEmotionalState,
    activeFlowType: args.activeFlowType ?? null,
    uiContext: args.uiContext ?? null,
    recentMemory,
    nowTs: Date.now(),
  });

  const roleGuess = guessRole({
    text,
    uiContext: args.uiContext ?? null,
    activeFlowType: args.activeFlowType ?? null,
    recentMemory,
    recentMemoryBias,
  });

  const pressureLevel =
    rawPressureLevel === "low" &&
    recentMemoryBias.reused &&
    recentMemoryBias.confidence !== "low" &&
    recentMemory?.lastPressureLevel &&
    recentMemory.lastPressureLevel !== "low"
      ? recentMemory.lastPressureLevel
      : rawPressureLevel;

  const emotionalState =
    rawEmotionalState === "neutral" &&
    recentMemoryBias.reused &&
    recentMemoryBias.confidence === "high" &&
    recentMemory?.lastEmotionalState &&
    recentMemory.lastEmotionalState !== "neutral"
      ? recentMemory.lastEmotionalState
      : rawEmotionalState;

  const guidanceStyle =
    recentMemoryBias.reused &&
    recentMemoryBias.confidence === "high" &&
    rawPressureLevel === "low" &&
    rawEmotionalState === "neutral" &&
    recentMemory?.lastGuidanceStyle
      ? recentMemory.lastGuidanceStyle
      : deriveGuidanceStyle({
          pressureLevel,
          emotionalState,
          roleGuess,
        });

  const shouldDeEscalate =
    emotionalState === "frustrated" || emotionalState === "overloaded";

  const shouldBeMoreDirective =
    guidanceStyle === "direct" ||
    guidanceStyle === "assertive_calm" ||
    pressureLevel === "high";

  const shouldAnticipateRisks =
    roleGuess === "direction" ||
    roleGuess === "mixed" ||
    pressureLevel !== "low" ||
    emotionalState === "doubtful";

  const shouldKeepItShort =
    pressureLevel === "high" ||
    emotionalState === "urgent" ||
    emotionalState === "overloaded";

  const adaptationSummary = buildAdaptationSummary({
    roleGuess,
    pressureLevel,
    emotionalState,
    guidanceStyle,
    shouldDeEscalate,
    shouldBeMoreDirective,
    shouldAnticipateRisks,
    recentMemoryBias,
  });

  const promptBlock = buildPromptBlock({
    roleGuess,
    pressureLevel,
    emotionalState,
    guidanceStyle,
    shouldDeEscalate,
    shouldBeMoreDirective,
    shouldAnticipateRisks,
    shouldKeepItShort,
    recentMemoryBias,
  });

  return {
    roleGuess,
    pressureLevel,
    emotionalState,
    guidanceStyle,
    shouldDeEscalate,
    shouldBeMoreDirective,
    shouldAnticipateRisks,
    shouldKeepItShort,
    adaptationSummary,
    promptBlock,
    recentMemoryBias,
  };
}
