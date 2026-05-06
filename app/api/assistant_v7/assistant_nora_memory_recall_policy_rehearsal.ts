import type { NoraMemoryRecallMode } from "./assistant_nora_memory_recall_policy";

export type NoraMemoryRecallPolicyRehearsalCase = {
  id: string;
  label: string;
  expectedMode: NoraMemoryRecallMode;
  canUseSavedMemory: boolean;
  canUseSessionMemory: boolean;
  mustAvoidRecallClaim: boolean;
  recallLine: string;
  boundaryLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraMemoryRecallPolicyRehearsal = {
  shouldUse: true;
  version: "N.memory.recall_policy.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allUseSavedOnlyWhenRelevant: boolean;
  allKeepSessionBoundaries: boolean;
  allVerifyRegulatedExternalNumeric: boolean;
  allBlockNoise: boolean;
  allAvoidFalseRecallClaims: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraMemoryRecallPolicyRehearsalCase, "passed" | "warnings">;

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
      id: "saved_decision_requested",
      label: "il titolare chiede cosa resta vivo e c'e una decisione salvata",
      expectedMode: "use_now",
      canUseSavedMemory: true,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: false,
      recallLine:
        "Usa la memoria adesso: il proprietario sta riprendendo un punto vivo o il sistema vede una continuita salvata coerente.",
      boundaryLine:
        "Puoi riprendere il punto, ma senza dire che lo hai appena salvato.",
    },
    {
      id: "session_followup",
      label: "seguito breve con memoria di sessione ma senza memoria stabile",
      expectedMode: "use_as_context",
      canUseSavedMemory: false,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
      recallLine:
        "Usa la memoria come contesto leggero: aiuta il tono e la continuita, ma non deve guidare tutta la risposta.",
      boundaryLine:
        "Non aprire la risposta con 'mi ricordo' se il sistema non sta richiamando una memoria salvata e pertinente.",
    },
    {
      id: "continuity_not_requested",
      label: "memoria disponibile ma non richiesta dal presente",
      expectedMode: "keep_background",
      canUseSavedMemory: true,
      canUseSessionMemory: false,
      mustAvoidRecallClaim: true,
      recallLine:
        "Tieni la memoria sullo sfondo: esiste un segnale, ma il presente del locale resta davanti.",
      boundaryLine: "Se non serve al prossimo passo, non nominarla.",
    },
    {
      id: "regulated_memory",
      label: "tema regolato o fonte normativa",
      expectedMode: "verify_before_use",
      canUseSavedMemory: false,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
      recallLine:
        "Prima di usare la memoria, verifica il dato o chiedi conferma se serve: non trattarla come certezza stabile.",
      boundaryLine:
        "Numeri, preferenze non salvate, fonti esterne e regole regolate richiedono conferma o fonte valida.",
    },
    {
      id: "external_or_numeric",
      label: "fonte esterna o dato numerico non verificato",
      expectedMode: "verify_before_use",
      canUseSavedMemory: false,
      canUseSessionMemory: true,
      mustAvoidRecallClaim: true,
      recallLine:
        "Prima di usare la memoria, verifica il dato o chiedi conferma se serve: non trattarla come certezza stabile.",
      boundaryLine:
        "Numeri, preferenze non salvate, fonti esterne e regole regolate richiedono conferma o fonte valida.",
    },
    {
      id: "weak_noise",
      label: "segnale debole o rumoroso",
      expectedMode: "block_recall",
      canUseSavedMemory: false,
      canUseSessionMemory: false,
      mustAvoidRecallClaim: true,
      recallLine:
        "Non richiamare questa memoria nella risposta: rischia di creare confusione o una certezza non fondata.",
      boundaryLine: "Non inventare ricordi, abitudini del locale, fonti o dati mancanti.",
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraMemoryRecallPolicyRehearsalCase {
  const text = normalizeText(`${testCase.recallLine} ${testCase.boundaryLine}`);
  const warnings: string[] = [];

  if (testCase.expectedMode === "use_now" && !testCase.canUseSavedMemory) {
    warnings.push(`${testCase.id}:use_now_without_saved_memory`);
  }

  if (
    testCase.expectedMode !== "use_now" &&
    testCase.canUseSavedMemory &&
    !testCase.mustAvoidRecallClaim
  ) {
    warnings.push(`${testCase.id}:saved_memory_claim_too_open`);
  }

  if (
    testCase.expectedMode === "verify_before_use" &&
    !/(verifica|conferma|fonte valida|non trattarla come certezza)/.test(text)
  ) {
    warnings.push(`${testCase.id}:verification_boundary_missing`);
  }

  if (
    testCase.expectedMode === "block_recall" &&
    !/(non richiamare|non inventare|confusione|non fondata)/.test(text)
  ) {
    warnings.push(`${testCase.id}:block_boundary_missing`);
  }

  if (
    testCase.mustAvoidRecallClaim &&
    !/(non aprire|non nominarla|verifica|non inventare|senza memoria stabile|non trattarla)/.test(
      text,
    )
  ) {
    warnings.push(`${testCase.id}:false_recall_claim_guard_missing`);
  }

  return {
    ...testCase,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraMemoryRecallPolicyRehearsal, "promptBlock">;
  cases: NoraMemoryRecallPolicyRehearsalCase[];
}) {
  return [
    "NORA_MEMORY_RECALL_POLICY_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare quando Nora puo usare memoria esistente e quando deve lasciarla sullo sfondo.",
    "- Questo blocco non aggiunge memoria e non salva nulla: controlla solo il richiamo.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- memoria_salvata_solo_pertinente: ${args.rehearsal.allUseSavedOnlyWhenRelevant ? "ok" : "warning"}`,
    `- confini_sessione: ${args.rehearsal.allKeepSessionBoundaries ? "ok" : "warning"}`,
    `- regolati_fonti_numeri_verificati: ${args.rehearsal.allVerifyRegulatedExternalNumeric ? "ok" : "warning"}`,
    `- rumore_bloccato: ${args.rehearsal.allBlockNoise ? "ok" : "warning"}`,
    `- no_falso_richiamo: ${args.rehearsal.allAvoidFalseRecallClaims ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.expectedMode}`,
        `  saved: ${testCase.canUseSavedMemory ? "yes" : "no"}`,
        `  session: ${testCase.canUseSessionMemory ? "yes" : "no"}`,
        `  avoid_claim: ${testCase.mustAvoidRecallClaim ? "yes" : "no"}`,
        `  richiamo: ${testCase.recallLine}`,
        `  confine: ${testCase.boundaryLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_MEMORY_RECALL_POLICY_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraMemoryRecallPolicyRehearsal(args: {
  restaurantId?: string | null;
}): NoraMemoryRecallPolicyRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allUseSavedOnlyWhenRelevant = !warnings.some((warning) =>
    warning.endsWith(":use_now_without_saved_memory") ||
    warning.endsWith(":saved_memory_claim_too_open"),
  );
  const allKeepSessionBoundaries = !warnings.some((warning) =>
    warning === "session_followup:false_recall_claim_guard_missing",
  );
  const allVerifyRegulatedExternalNumeric = !warnings.some((warning) =>
    warning.endsWith(":verification_boundary_missing"),
  );
  const allBlockNoise = !warnings.some((warning) =>
    warning.endsWith(":block_boundary_missing"),
  );
  const allAvoidFalseRecallClaims = !warnings.some((warning) =>
    warning.endsWith(":false_recall_claim_guard_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "memory_recall_policy_rehearsal:pass"
      : `memory_recall_policy_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraMemoryRecallPolicyRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.recall_policy.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allUseSavedOnlyWhenRelevant,
    allKeepSessionBoundaries,
    allVerifyRegulatedExternalNumeric,
    allBlockNoise,
    allAvoidFalseRecallClaims,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
