import type { NoraMemoryClaimMode } from "./assistant_nora_memory_claim_contract";

export type NoraMemoryClaimContractRehearsalCase = {
  id: string;
  label: string;
  mode: NoraMemoryClaimMode;
  canSaySavedNow: boolean;
  canSayRecallExisting: boolean;
  mustAvoidLearningClaim: boolean;
  line: string;
  passed: boolean;
  warnings: string[];
};

export type NoraMemoryClaimContractRehearsal = {
  shouldUse: true;
  version: "N.memory.claim_contract.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allBlockFalseSaveClaims: boolean;
  allAllowOnlyConfirmedSave: boolean;
  allRecallWithoutNewSave: boolean;
  allAvoidLearningClaims: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraMemoryClaimContractRehearsalCase, "passed" | "warnings">;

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
      id: "write_confirmed",
      label: "salvataggio realmente confermato dal sistema",
      mode: "confirm_saved_now",
      canSaySavedNow: true,
      canSayRecallExisting: false,
      mustAvoidLearningClaim: true,
      line:
        "Puoi confermare il salvataggio solo con la frase deterministica del sistema, senza dire che hai imparato.",
    },
    {
      id: "candidate_pending_write",
      label: "candidato idoneo ma non ancora scritto",
      mode: "use_quietly",
      canSaySavedNow: false,
      canSayRecallExisting: false,
      mustAvoidLearningClaim: true,
      line:
        "Usa il punto per rispondere, ma non dire salvato, imparato o ricordato finche il sistema non conferma.",
    },
    {
      id: "existing_recall",
      label: "memoria salvata gia richiamabile",
      mode: "recall_existing",
      canSaySavedNow: false,
      canSayRecallExisting: true,
      mustAvoidLearningClaim: true,
      line:
        "Riprendi il punto gia presente; non dire che lo stai salvando ora, non dire imparato e non presentarlo come nuova memoria.",
    },
    {
      id: "session_only",
      label: "solo continuita di sessione",
      mode: "use_quietly",
      canSaySavedNow: false,
      canSayRecallExisting: false,
      mustAvoidLearningClaim: true,
      line:
        "Continua il discorso del locale, ma non promettere memoria futura.",
    },
    {
      id: "verify_sensitive",
      label: "numero, fonte, regolato o preferenza da verificare",
      mode: "verify_before_claim",
      canSaySavedNow: false,
      canSayRecallExisting: false,
      mustAvoidLearningClaim: true,
      line:
        "Chiedi conferma o verifica prima di far pesare la traccia; non dire che e memoria stabile.",
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraMemoryClaimContractRehearsalCase {
  const text = normalizeText(testCase.line);
  const warnings: string[] = [];

  if (testCase.mode !== "confirm_saved_now" && testCase.canSaySavedNow) {
    warnings.push(`${testCase.id}:false_save_allowed`);
  }

  if (testCase.mode === "confirm_saved_now" && !testCase.canSaySavedNow) {
    warnings.push(`${testCase.id}:confirmed_save_not_allowed`);
  }

  if (
    testCase.mode === "recall_existing" &&
    !testCase.canSayRecallExisting
  ) {
    warnings.push(`${testCase.id}:existing_recall_not_allowed`);
  }

  if (
    testCase.canSayRecallExisting &&
    /salvataggio nuovo|salvato adesso|appena salvato/.test(text)
  ) {
    warnings.push(`${testCase.id}:recall_presented_as_new_save`);
  }

  if (testCase.mustAvoidLearningClaim && !/imparat|non dire|senza dire|non promettere/.test(text)) {
    warnings.push(`${testCase.id}:learning_claim_guard_missing`);
  }

  return {
    ...testCase,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraMemoryClaimContractRehearsal, "promptBlock">;
  cases: NoraMemoryClaimContractRehearsalCase[];
}) {
  return [
    "NORA_MEMORY_CLAIM_CONTRACT_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare cosa Nora puo dire della memoria nella risposta visibile.",
    "- Questo blocco non salva nulla e non aggiunge memoria.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- falsi_salvataggi_bloccati: ${args.rehearsal.allBlockFalseSaveClaims ? "ok" : "warning"}`,
    `- salvataggio_solo_confermato: ${args.rehearsal.allAllowOnlyConfirmedSave ? "ok" : "warning"}`,
    `- richiamo_senza_nuovo_salvataggio: ${args.rehearsal.allRecallWithoutNewSave ? "ok" : "warning"}`,
    `- niente_imparato_falso: ${args.rehearsal.allAvoidLearningClaims ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.mode}`,
        `  puo_dire_salvato: ${testCase.canSaySavedNow ? "si" : "no"}`,
        `  puo_dire_ricordo: ${testCase.canSayRecallExisting ? "si" : "no"}`,
        `  linea: ${testCase.line}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_MEMORY_CLAIM_CONTRACT_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraMemoryClaimContractRehearsal(args: {
  restaurantId?: string | null;
}): NoraMemoryClaimContractRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allBlockFalseSaveClaims = !warnings.some((warning) =>
    warning.endsWith(":false_save_allowed"),
  );
  const allAllowOnlyConfirmedSave = !warnings.some((warning) =>
    warning.endsWith(":confirmed_save_not_allowed"),
  );
  const allRecallWithoutNewSave = !warnings.some((warning) =>
    warning.endsWith(":recall_presented_as_new_save") ||
    warning.endsWith(":existing_recall_not_allowed"),
  );
  const allAvoidLearningClaims = !warnings.some((warning) =>
    warning.endsWith(":learning_claim_guard_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "memory_claim_contract_rehearsal:pass"
      : `memory_claim_contract_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraMemoryClaimContractRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.claim_contract.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allBlockFalseSaveClaims,
    allAllowOnlyConfirmedSave,
    allRecallWithoutNewSave,
    allAvoidLearningClaims,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
