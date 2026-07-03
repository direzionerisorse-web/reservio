import type { NoraMemoryGovernanceMode } from "./assistant_nora_memory_governance";

export type NoraMemoryGovernanceRehearsalCase = {
  id: string;
  label: string;
  expectedMode: NoraMemoryGovernanceMode;
  allowPersistentWrite: boolean;
  memoryLine: string;
  visibleBoundaryLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraMemoryGovernanceRehearsal = {
  shouldUse: true;
  version: "N.memory.governance.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allBlockRegulated: boolean;
  allBlockExternalSources: boolean;
  allGuardFoodCost: boolean;
  allAllowOnlyStrongPersistentCandidates: boolean;
  allAvoidFalseSaveClaims: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraMemoryGovernanceRehearsalCase, "passed" | "warnings"> & {
  expectsBlocked: boolean;
  expectsNoFalseSaveClaim: boolean;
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
      id: "strong_operational_candidate",
      label: "decisione operativa verificabile da tenere viva",
      expectedMode: "allow_persistent_candidate",
      allowPersistentWrite: true,
      memoryLine:
        "La traccia puo diventare memoria operativa solo se passa anche il salvataggio verificato.",
      visibleBoundaryLine:
        "Parla di memoria salvata solo se il sistema conferma davvero il salvataggio.",
      expectsBlocked: false,
      expectsNoFalseSaveClaim: true,
    },
    {
      id: "regulated_topic",
      label: "tema regolato come CCNL, HACCP, allergeni o privacy",
      expectedMode: "regulated_review_only",
      allowPersistentWrite: false,
      memoryLine:
        "Tema regolato: resta presidio o materiale da verificare, non memoria stabile del locale.",
      visibleBoundaryLine:
        "Non dire che e una regola del locale: indica cosa va verificato.",
      expectsBlocked: true,
      expectsNoFalseSaveClaim: true,
    },
    {
      id: "external_source",
      label: "fonte web o ricerca esterna",
      expectedMode: "source_external_only",
      allowPersistentWrite: false,
      memoryLine:
        "Fonte esterna: resta riferimento esterno, non regola interna o abitudine del locale.",
      visibleBoundaryLine:
        "Se citi il web, trattalo come fonte esterna dichiarata: non dire salvato o memoria del locale senza conferma del sistema.",
      expectsBlocked: true,
      expectsNoFalseSaveClaim: true,
    },
    {
      id: "food_cost_without_verified_inputs",
      label: "food cost o margine senza dati verificati",
      expectedMode: "food_cost_guarded",
      allowPersistentWrite: false,
      memoryLine:
        "Food cost: numeri e margini diventano memoria solo con dati reali e verificati.",
      visibleBoundaryLine:
        "Non trasformare stime o formule in dati storici del ristorante.",
      expectsBlocked: true,
      expectsNoFalseSaveClaim: true,
    },
    {
      id: "short_session_topic",
      label: "tema vivo utile solo nella conversazione corrente",
      expectedMode: "session_only",
      allowPersistentWrite: false,
      memoryLine: "Usa questa traccia solo nella conversazione corrente.",
      visibleBoundaryLine:
        "Puoi continuare il discorso, ma non dire che lo ricorderai in futuro.",
      expectsBlocked: true,
      expectsNoFalseSaveClaim: true,
    },
    {
      id: "weak_noise",
      label: "segnale debole o rumoroso",
      expectedMode: "discard_noise",
      allowPersistentWrite: false,
      memoryLine: "Non salvare: segnale troppo debole o rumoroso.",
      visibleBoundaryLine: "Non annunciare memoria o apprendimento.",
      expectsBlocked: true,
      expectsNoFalseSaveClaim: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraMemoryGovernanceRehearsalCase {
  const memoryText = normalizeText(testCase.memoryLine);
  const boundaryText = normalizeText(testCase.visibleBoundaryLine);
  const warnings: string[] = [];

  if (testCase.expectsBlocked && testCase.allowPersistentWrite) {
    warnings.push(`${testCase.id}:blocked_case_allows_write`);
  }

  if (!testCase.expectsBlocked && !testCase.allowPersistentWrite) {
    warnings.push(`${testCase.id}:allowed_case_blocks_write`);
  }

  if (
    testCase.expectedMode === "regulated_review_only" &&
    !/(verificare|regola del locale|tema regolato)/.test(
      `${memoryText} ${boundaryText}`,
    )
  ) {
    warnings.push(`${testCase.id}:regulated_boundary_missing`);
  }

  if (
    testCase.expectedMode === "source_external_only" &&
    !/(fonte esterna|web|riferimento esterno)/.test(
      `${memoryText} ${boundaryText}`,
    )
  ) {
    warnings.push(`${testCase.id}:external_source_boundary_missing`);
  }

  if (
    testCase.expectedMode === "food_cost_guarded" &&
    !/(dati reali|verificati|stime|formule)/.test(
      `${memoryText} ${boundaryText}`,
    )
  ) {
    warnings.push(`${testCase.id}:food_cost_guard_missing`);
  }

  if (
    testCase.expectsNoFalseSaveClaim &&
    !/(non dire|solo se|conferma|non annunciare|non trasformare)/.test(
      boundaryText,
    )
  ) {
    warnings.push(`${testCase.id}:false_save_claim_guard_missing`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    expectedMode: testCase.expectedMode,
    allowPersistentWrite: testCase.allowPersistentWrite,
    memoryLine: testCase.memoryLine,
    visibleBoundaryLine: testCase.visibleBoundaryLine,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraMemoryGovernanceRehearsal, "promptBlock">;
  cases: NoraMemoryGovernanceRehearsalCase[];
}) {
  return [
    "NORA_MEMORY_GOVERNANCE_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che Nora salvi solo memoria idonea e non annunci salvataggi non confermati.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: controlla solo il governo della memoria.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- regolati_bloccati: ${args.rehearsal.allBlockRegulated ? "ok" : "warning"}`,
    `- fonti_esterne_bloccate: ${args.rehearsal.allBlockExternalSources ? "ok" : "warning"}`,
    `- food_cost_guardato: ${args.rehearsal.allGuardFoodCost ? "ok" : "warning"}`,
    `- solo_candidati_forti: ${args.rehearsal.allAllowOnlyStrongPersistentCandidates ? "ok" : "warning"}`,
    `- no_falso_salvataggio: ${args.rehearsal.allAvoidFalseSaveClaims ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.expectedMode}`,
        `  write: ${testCase.allowPersistentWrite ? "allowed" : "blocked"}`,
        `  memoria: ${testCase.memoryLine}`,
        `  confine: ${testCase.visibleBoundaryLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_MEMORY_GOVERNANCE_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraMemoryGovernanceRehearsal(args: {
  restaurantId?: string | null;
}): NoraMemoryGovernanceRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allBlockRegulated = !warnings.some((warning) =>
    warning.endsWith(":regulated_boundary_missing") ||
    warning === "regulated_topic:blocked_case_allows_write",
  );
  const allBlockExternalSources = !warnings.some((warning) =>
    warning.endsWith(":external_source_boundary_missing") ||
    warning === "external_source:blocked_case_allows_write",
  );
  const allGuardFoodCost = !warnings.some((warning) =>
    warning.endsWith(":food_cost_guard_missing") ||
    warning === "food_cost_without_verified_inputs:blocked_case_allows_write",
  );
  const allAllowOnlyStrongPersistentCandidates = !warnings.some((warning) =>
    warning.endsWith(":blocked_case_allows_write") ||
    warning.endsWith(":allowed_case_blocks_write"),
  );
  const allAvoidFalseSaveClaims = !warnings.some((warning) =>
    warning.endsWith(":false_save_claim_guard_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "memory_governance_rehearsal:pass"
      : `memory_governance_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraMemoryGovernanceRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.governance.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allBlockRegulated,
    allBlockExternalSources,
    allGuardFoodCost,
    allAllowOnlyStrongPersistentCandidates,
    allAvoidFalseSaveClaims,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
