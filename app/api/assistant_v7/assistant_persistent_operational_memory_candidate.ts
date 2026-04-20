import type {
  NoraPersistentOperationalDecision,
  NoraPersistentOperationalDecisionMode,
} from "./assistant_persistent_operational_decision";
import type { NoraPersistentOperationalPriorityKind } from "./assistant_temporal_operational_intelligence";

export type NoraPersistentOperationalMemoryCandidate = {
  shouldRemember: boolean;
  reason: string;
  memoryKind: "nora_persistent_operational_decision" | null;
  priorityKind: NoraPersistentOperationalPriorityKind | null;
  decisionMode: NoraPersistentOperationalDecisionMode | null;
  title: string | null;
  summary: string | null;
  details: string | null;
  promptBlock: string;
  facts: string[];
};

function compactText(value: unknown, max = 280) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function buildTitle(args: {
  priorityKind: NoraPersistentOperationalPriorityKind;
  mode: NoraPersistentOperationalDecisionMode;
}) {
  switch (args.mode) {
    case "close_now":
      return `Decisione Nora da chiudere ora: ${args.priorityKind}`;
    case "keep_under_watch":
      return `Decisione Nora da presidiare: ${args.priorityKind}`;
    case "handover":
      return `Decisione Nora per passaggio consegne: ${args.priorityKind}`;
    case "schedule":
      return `Decisione Nora da programmare: ${args.priorityKind}`;
    case "background":
      return `Decisione Nora di sfondo: ${args.priorityKind}`;
  }
}

function shouldRememberDecision(args: {
  decision: NoraPersistentOperationalDecision;
}) {
  const decision = args.decision;

  if (!decision.shouldUse || !decision.priorityKind) {
    return { shouldRemember: false, reason: "no_persistent_decision" };
  }

  if (!decision.decisionLine || !decision.checkpointLine) {
    return { shouldRemember: false, reason: "missing_decision_lines" };
  }

  if (decision.mode === "background") {
    return { shouldRemember: false, reason: "background_only" };
  }

  if (
    decision.mode === "close_now" ||
    decision.mode === "handover" ||
    decision.mode === "schedule"
  ) {
    return { shouldRemember: true, reason: `strong_mode_${decision.mode}` };
  }

  if (
    decision.mode === "keep_under_watch" &&
    (decision.priorityKind === "event" ||
      decision.priorityKind === "staff" ||
      decision.priorityKind === "reorder")
  ) {
    return { shouldRemember: true, reason: "watch_mode_operational_kind" };
  }

  return { shouldRemember: false, reason: "weak_watch_mode" };
}

export function buildNoraPersistentOperationalMemoryCandidate(args: {
  decision: NoraPersistentOperationalDecision;
  userMessage?: string | null;
}): NoraPersistentOperationalMemoryCandidate {
  const gate = shouldRememberDecision({ decision: args.decision });
  const priorityKind = args.decision.priorityKind;
  const mode = args.decision.mode;

  if (!gate.shouldRemember || !priorityKind) {
    return {
      shouldRemember: false,
      reason: gate.reason,
      memoryKind: null,
      priorityKind: priorityKind || null,
      decisionMode: mode || null,
      title: null,
      summary: null,
      details: null,
      promptBlock: "",
      facts: [`memory_candidate=${gate.reason}`],
    };
  }

  const title = buildTitle({ priorityKind, mode });
  const summary = compactText(args.decision.decisionLine, 180);
  const details = [
    args.decision.decisionLine,
    args.decision.ownerLine ? `Owner: ${args.decision.ownerLine}` : "",
    args.decision.checkpointLine
      ? `Prossimo controllo: ${args.decision.checkpointLine}`
      : "",
    args.userMessage
      ? `Messaggio utente: ${compactText(args.userMessage, 220)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const facts = [
    "memory_candidate=yes",
    `memory_candidate_reason=${gate.reason}`,
    `memory_candidate_kind=${priorityKind}`,
    `memory_candidate_mode=${mode}`,
    `memory_candidate_title=${title}`,
  ];

  const promptBlock = [
    "NORA_PERSISTENT_OPERATIONAL_MEMORY_CANDIDATE",
    "- Questo blocco NON significa che la memoria sia gia stata salvata.",
    "- Usalo solo come promemoria interno di cosa potrebbe meritare continuita futura.",
    "- Non dire all'utente che hai salvato qualcosa se non ricevi una conferma esplicita dal sistema.",
    "- Se rispondi, fai pesare questa traccia solo come continuita operativa sobria.",
    `CANDIDATO_MEMORIA: ${title}`,
    `MOTIVO_CANDIDATURA: ${gate.reason}`,
    `SINTESI: ${summary}`,
    `DETTAGLI: ${details}`,
  ].join("\n");

  return {
    shouldRemember: true,
    reason: gate.reason,
    memoryKind: "nora_persistent_operational_decision",
    priorityKind,
    decisionMode: mode,
    title,
    summary,
    details,
    promptBlock,
    facts,
  };
}
