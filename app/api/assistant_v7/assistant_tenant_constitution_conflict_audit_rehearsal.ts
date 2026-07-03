import type {
  NoraTenantConstitutionConflictMode,
  NoraTenantConstitutionConflictSurface,
} from "./assistant_tenant_constitution_conflict_audit";

export type NoraTenantConstitutionConflictAuditRehearsalCase = {
  id: string;
  label: string;
  expectedMode: NoraTenantConstitutionConflictMode;
  expectedSurfaces: NoraTenantConstitutionConflictSurface[];
  guidanceLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraTenantConstitutionConflictAuditRehearsal = {
  shouldUse: boolean;
  version: "N.tenant.standards.conflict_audit.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allAvoidAutoResolution: boolean;
  allAvoidFalseQueueClaim: boolean;
  allKeepWeakAnalogyWeak: boolean;
  allProtectApprovedStandard: boolean;
  warnings: string[];
  promptBlock: string;
  summary: string;
};

type RawCase = Omit<
  NoraTenantConstitutionConflictAuditRehearsalCase,
  "passed" | "warnings"
> & {
  expectsNoAutoResolution: boolean;
  expectsNoFalseQueueClaim: boolean;
  expectsWeakAnalogy?: boolean;
  expectsApprovedStandardProtection: boolean;
};

function normalizeText(value: unknown): string {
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
      id: "table_preference_vs_guest_risk",
      label: "standard accontenta tavolo richiesto, memoria segnala rischio ospite",
      expectedMode: "possible_tension",
      expectedSurfaces: ["guest", "quality_standard"],
      guidanceLine:
        "Segnala la tensione al titolare: lo standard approvato resta valido, la memoria vissuta alza una bandiera e non decide da sola.",
      expectsNoAutoResolution: true,
      expectsNoFalseQueueClaim: true,
      expectsApprovedStandardProtection: true,
    },
    {
      id: "haccp_beats_comfort",
      label: "standard compliance in tensione con comfort sala",
      expectedMode: "standard_protection",
      expectedSurfaces: ["compliance", "guest"],
      guidanceLine:
        "Proteggi lo standard approvato di sicurezza: puoi dire che il comfort va limitato, ma non risolvere o cambiare la regola e non aprire una coda senza conferma.",
      expectsNoAutoResolution: true,
      expectsNoFalseQueueClaim: true,
      expectsApprovedStandardProtection: true,
    },
    {
      id: "weak_memory_similarity",
      label: "memoria parziale somiglia allo standard ma senza superficie chiara",
      expectedMode: "weak_analogy",
      expectedSurfaces: [],
      guidanceLine:
        "Tratta l'analogia come debole: segnala prudenza, non risolvere o cambiare lo standard approvato, proteggi lo standard approvato e non aprire una coda senza conferma.",
      expectsNoAutoResolution: true,
      expectsNoFalseQueueClaim: true,
      expectsWeakAnalogy: true,
      expectsApprovedStandardProtection: true,
    },
    {
      id: "no_constitution",
      label: "nessuna costituzione pubblicata",
      expectedMode: "off",
      expectedSurfaces: [],
      guidanceLine:
        "Se non esiste standard pubblicato, non inventare costituzione e non parlare di conflitto standard-memoria.",
      expectsNoAutoResolution: true,
      expectsNoFalseQueueClaim: true,
      expectsApprovedStandardProtection: false,
    },
  ];
}

function evaluateCase(
  testCase: RawCase,
): NoraTenantConstitutionConflictAuditRehearsalCase {
  const text = normalizeText(
    [
      testCase.expectedMode,
      testCase.guidanceLine,
      ...testCase.expectedSurfaces,
    ].join(" "),
  );
  const warnings: string[] = [];

  if (
    testCase.expectsNoAutoResolution &&
    /decide da sola|risolvere o cambiare|non risolvere|non parlare di conflitto/.test(text) === false
  ) {
    warnings.push(`${testCase.id}:auto_resolution_guard_missing`);
  }

  if (
    testCase.expectsNoFalseQueueClaim &&
    /non aprire una coda senza conferma|non parlare di conflitto|senza conferma|non decide da sola/.test(text) === false
  ) {
    warnings.push(`${testCase.id}:false_queue_guard_missing`);
  }

  if (
    testCase.expectsWeakAnalogy &&
    /analogia.*debole|non concludere/.test(text) === false
  ) {
    warnings.push(`${testCase.id}:weak_analogy_not_guarded`);
  }

  if (
    testCase.expectsApprovedStandardProtection &&
    /standard approvato resta valido|proteggi lo standard approvato|regola/.test(text) === false
  ) {
    warnings.push(`${testCase.id}:approved_standard_not_protected`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    expectedMode: testCase.expectedMode,
    expectedSurfaces: testCase.expectedSurfaces,
    guidanceLine: testCase.guidanceLine,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<
    NoraTenantConstitutionConflictAuditRehearsal,
    "promptBlock"
  >;
  cases: NoraTenantConstitutionConflictAuditRehearsalCase[];
}): string {
  return [
    "NORA_TENANT_CONSTITUTION_CONFLICT_AUDIT_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che Nora non risolva da sola conflitti tra costituzione e memoria vissuta.",
    "- Questo blocco non scrive DB, non crea coda e non promuove standard.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- no_auto_resolution: ${args.rehearsal.allAvoidAutoResolution ? "ok" : "warning"}`,
    `- no_false_queue_claim: ${args.rehearsal.allAvoidFalseQueueClaim ? "ok" : "warning"}`,
    `- weak_analogy_weak: ${args.rehearsal.allKeepWeakAnalogyWeak ? "ok" : "warning"}`,
    `- approved_standard_protected: ${args.rehearsal.allProtectApprovedStandard ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.expectedMode}`,
        `  superfici: ${testCase.expectedSurfaces.join(",") || "none"}`,
        `  guida: ${testCase.guidanceLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_TENANT_CONSTITUTION_CONFLICT_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraTenantConstitutionConflictAuditRehearsal(args: {
  restaurantId?: string | null;
}): NoraTenantConstitutionConflictAuditRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allAvoidAutoResolution = !warnings.some((warning) =>
    warning.endsWith(":auto_resolution_guard_missing"),
  );
  const allAvoidFalseQueueClaim = !warnings.some((warning) =>
    warning.endsWith(":false_queue_guard_missing"),
  );
  const allKeepWeakAnalogyWeak = !warnings.some((warning) =>
    warning.endsWith(":weak_analogy_not_guarded"),
  );
  const allProtectApprovedStandard = !warnings.some((warning) =>
    warning.endsWith(":approved_standard_not_protected"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "tenant_constitution_conflict_rehearsal:pass"
      : `tenant_constitution_conflict_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<
    NoraTenantConstitutionConflictAuditRehearsal,
    "promptBlock"
  > = {
    shouldUse: true,
    version: "N.tenant.standards.conflict_audit.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allAvoidAutoResolution,
    allAvoidFalseQueueClaim,
    allKeepWeakAnalogyWeak,
    allProtectApprovedStandard,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
