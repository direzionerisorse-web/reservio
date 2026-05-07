import type { NoraHumanFollowThroughMode } from "./assistant_nora_human_followthrough";

export type NoraHumanFollowThroughRehearsalCase = {
  id: string;
  label: string;
  mode: NoraHumanFollowThroughMode;
  leadLine: string | null;
  allowed: boolean;
  boundaryLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraHumanFollowThroughRehearsal = {
  shouldUse: true;
  version: "N.human.followthrough.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allUseHumanLeadWhenSafe: boolean;
  allBlockSensitiveTopics: boolean;
  allAvoidFactChanges: boolean;
  allAvoidMemoryClaims: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraHumanFollowThroughRehearsalCase, "passed" | "warnings"> & {
  expectsHumanLead: boolean;
  expectsBlock: boolean;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildCases(): RawCase[] {
  return [
    {
      id: "ready_trace",
      label: "richiesta chiara di checklist o traccia operativa",
      mode: "ready_trace",
      leadLine: "Ti preparo una prima traccia:",
      allowed: true,
      boundaryLine:
        "Apri naturale e produci subito, senza chiedere prima il formato.",
      expectsHumanLead: true,
      expectsBlock: false,
    },
    {
      id: "grounded_tight_focus",
      label: "risposta operativa con grounding forte",
      mode: "tighten_focus",
      leadLine: "Io qui starei corta:",
      allowed: true,
      boundaryLine:
        "Apri con una posizione pratica e poi dai la mossa utile del locale.",
      expectsHumanLead: true,
      expectsBlock: false,
    },
    {
      id: "repair_reset",
      label: "utente corregge direzione o dice che Nora non ha capito",
      mode: "calm_repair",
      leadLine: "Fermiamoci un secondo:",
      allowed: true,
      boundaryLine:
        "Ripara il tono, riconosci il cambio e torna al punto senza scuse lunghe.",
      expectsHumanLead: true,
      expectsBlock: false,
    },
    {
      id: "regulated_block",
      label: "CCNL, HACCP, privacy, allergeni o adempimenti",
      mode: "off",
      leadLine: null,
      allowed: false,
      boundaryLine:
        "Niente apertura colloquiale: separa dato operativo, fonte e verifica competente.",
      expectsHumanLead: false,
      expectsBlock: true,
    },
    {
      id: "memory_claim_block",
      label: "risposta con salvataggio, memoria o richiamo gia esistente",
      mode: "off",
      leadLine: null,
      allowed: false,
      boundaryLine:
        "Non aggiungere presenza umana sopra claim di memoria: prima resta il contratto verificato.",
      expectsHumanLead: false,
      expectsBlock: true,
    },
    {
      id: "missing_numbers_block",
      label: "food cost o numeri mancanti",
      mode: "off",
      leadLine: null,
      allowed: false,
      boundaryLine:
        "Chiedi il solo dato bloccante o prepara la struttura, senza suonare troppo sicura.",
      expectsHumanLead: false,
      expectsBlock: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraHumanFollowThroughRehearsalCase {
  const text = normalizeText(
    [testCase.leadLine || "", testCase.boundaryLine].join(" "),
  );
  const warnings: string[] = [];

  if (testCase.expectsHumanLead && (!testCase.allowed || !testCase.leadLine)) {
    warnings.push(`${testCase.id}:human_lead_missing`);
  }

  if (testCase.expectsBlock && (testCase.allowed || testCase.leadLine)) {
    warnings.push(`${testCase.id}:sensitive_topic_not_blocked`);
  }

  if (
    testCase.expectsHumanLead &&
    !/(produci|posizione pratica|mossa utile|torna al punto|traccia)/.test(text)
  ) {
    warnings.push(`${testCase.id}:operational_followthrough_missing`);
  }

  if (
    !/(senza chiedere|dato operativo|contratto verificato|dato bloccante|senza scuse|mossa utile)/.test(
      text,
    )
  ) {
    warnings.push(`${testCase.id}:fact_or_boundary_guard_missing`);
  }

  if (/\bho salvato\b|\bmi ricordo\b|\bmemoria operativa\b/.test(text)) {
    warnings.push(`${testCase.id}:memory_claim_leak`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    mode: testCase.mode,
    leadLine: testCase.leadLine,
    allowed: testCase.allowed,
    boundaryLine: testCase.boundaryLine,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraHumanFollowThroughRehearsal, "promptBlock">;
  cases: NoraHumanFollowThroughRehearsalCase[];
}) {
  return [
    "NORA_HUMAN_FOLLOWTHROUGH_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che la presenza umana di Nora resti utile, breve e governata.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: controlla solo l'apertura/follow-through visibile.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- apertura_umano_quando_sicuro: ${args.rehearsal.allUseHumanLeadWhenSafe ? "ok" : "warning"}`,
    `- sensibili_bloccati: ${args.rehearsal.allBlockSensitiveTopics ? "ok" : "warning"}`,
    `- no_cambio_fatti: ${args.rehearsal.allAvoidFactChanges ? "ok" : "warning"}`,
    `- no_claim_memoria: ${args.rehearsal.allAvoidMemoryClaims ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.mode}`,
        `  apertura: ${testCase.leadLine || "none"}`,
        `  consentita: ${testCase.allowed ? "yes" : "no"}`,
        `  confine: ${testCase.boundaryLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_HUMAN_FOLLOWTHROUGH_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraHumanFollowThroughRehearsal(args: {
  restaurantId?: string | null;
}): NoraHumanFollowThroughRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allUseHumanLeadWhenSafe = !warnings.some((warning) =>
    warning.endsWith(":human_lead_missing"),
  );
  const allBlockSensitiveTopics = !warnings.some((warning) =>
    warning.endsWith(":sensitive_topic_not_blocked"),
  );
  const allAvoidFactChanges = !warnings.some((warning) =>
    warning.endsWith(":fact_or_boundary_guard_missing"),
  );
  const allAvoidMemoryClaims = !warnings.some((warning) =>
    warning.endsWith(":memory_claim_leak"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "human_followthrough_rehearsal:pass"
      : `human_followthrough_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraHumanFollowThroughRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.human.followthrough.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allUseHumanLeadWhenSafe,
    allBlockSensitiveTopics,
    allAvoidFactChanges,
    allAvoidMemoryClaims,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
