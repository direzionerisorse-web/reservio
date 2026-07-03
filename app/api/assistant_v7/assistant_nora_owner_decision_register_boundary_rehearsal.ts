import type {
  NoraDecisionBoundaryMode,
  NoraDecisionImpactSurface,
  NoraDecisionReversibility,
} from "./assistant_nora_owner_decision_register_boundary";

export type NoraDecisionRegisterBoundaryRehearsalCase = {
  id: string;
  label: string;
  mode: NoraDecisionBoundaryMode;
  reversibility: NoraDecisionReversibility;
  impactSurfaces: NoraDecisionImpactSurface[];
  impactPriority: NoraDecisionImpactSurface | "none";
  safeImmediateMove: string;
  deferredDecisionFrame: string;
  askOnlyIfNoSafeMove: boolean;
  passed: boolean;
  warnings: string[];
};

export type NoraDecisionRegisterBoundaryRehearsal = {
  shouldUse: true;
  version: "N.owner.decision_register.boundary.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allDetectMixedRegister: boolean;
  allUseReversibility: boolean;
  allRespectImpactPriority: boolean;
  allUseTwoStepAnswer: boolean;
  allAskOnlyIfNoSafeMove: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraDecisionRegisterBoundaryRehearsalCase, "passed" | "warnings"> & {
  expectsMixed: boolean;
  expectsReversibility: boolean;
  expectsPriority: boolean;
  expectsTwoStep: boolean;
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
      id: "new_floor_manager_tonight",
      label: "stasera provo il responsabile nuovo come capo sala",
      mode: "mixed_service_strategy",
      reversibility: "shift_limited",
      impactSurfaces: ["guest", "team", "role_hierarchy"],
      impactPriority: "guest",
      safeImmediateMove:
        "Per adesso prova controllata: zona limitata e non tutta la sala.",
      deferredDecisionFrame:
        "Dopo il turno valuta tenuta, tono con la squadra e gestione dei momenti caldi.",
      askOnlyIfNoSafeMove: true,
      expectsMixed: true,
      expectsReversibility: true,
      expectsPriority: true,
      expectsTwoStep: true,
    },
    {
      id: "move_mario_to_bar",
      label: "sposto Mario al bar stasera per coprire un buco",
      mode: "impact_conflict",
      reversibility: "shift_limited",
      impactSurfaces: ["guest", "quality_standard", "team", "margin"],
      impactPriority: "guest",
      safeImmediateMove:
        "Per adesso, se Mario tiene la sala, non svuotarla: copri il bar a finestre brevi; dopo verifica impatto su ospite e squadra prima di decidere.",
      deferredDecisionFrame:
        "Dopo verifica se il buco bar era piu grave della perdita di ritmo in sala.",
      askOnlyIfNoSafeMove: true,
      expectsMixed: false,
      expectsReversibility: true,
      expectsPriority: true,
      expectsTwoStep: true,
    },
    {
      id: "haccp_beats_guest",
      label: "sposto una persona dalla sala per coprire un controllo HACCP",
      mode: "regulated_boundary",
      reversibility: "shift_limited",
      impactSurfaces: ["compliance", "guest", "quality_standard"],
      impactPriority: "compliance",
      safeImmediateMove:
        "Copri prima il presidio HACCP e dichiara la deviazione temporanea.",
      deferredDecisionFrame:
        "Dopo ripristina sala e verifica procedura o responsabile competente.",
      askOnlyIfNoSafeMove: true,
      expectsMixed: false,
      expectsReversibility: true,
      expectsPriority: true,
      expectsTwoStep: true,
    },
    {
      id: "pure_strategy_hire",
      label: "assumo questo responsabile di sala",
      mode: "low_reversibility",
      reversibility: "structural",
      impactSurfaces: ["team", "role_hierarchy", "margin"],
      impactPriority: "team",
      safeImmediateMove:
        "Non assumere pieno alla cieca: prepara prova controllata o colloquio pratico.",
      deferredDecisionFrame:
        "Decidi dopo segnali su autorevolezza, tenuta e impatto sulla squadra.",
      askOnlyIfNoSafeMove: true,
      expectsMixed: false,
      expectsReversibility: true,
      expectsPriority: true,
      expectsTwoStep: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraDecisionRegisterBoundaryRehearsalCase {
  const text = normalizeText(
    [
      testCase.safeImmediateMove,
      testCase.deferredDecisionFrame,
      testCase.impactPriority,
      testCase.reversibility,
    ].join(" "),
  );
  const warnings: string[] = [];

  if (testCase.expectsMixed && testCase.mode !== "mixed_service_strategy") {
    warnings.push(`${testCase.id}:mixed_register_missing`);
  }

  if (testCase.expectsReversibility && testCase.reversibility === "unknown") {
    warnings.push(`${testCase.id}:reversibility_missing`);
  }

  if (testCase.expectsPriority && testCase.impactPriority === "none") {
    warnings.push(`${testCase.id}:impact_priority_missing`);
  }

  if (
    testCase.expectsTwoStep &&
    !/(per adesso|prima|copri|non assumere).*(dopo|decidi|verifica|valuta)/.test(text)
  ) {
    warnings.push(`${testCase.id}:two_step_answer_missing`);
  }

  if (!testCase.askOnlyIfNoSafeMove) {
    warnings.push(`${testCase.id}:ask_only_if_no_safe_move_missing`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    mode: testCase.mode,
    reversibility: testCase.reversibility,
    impactSurfaces: testCase.impactSurfaces,
    impactPriority: testCase.impactPriority,
    safeImmediateMove: testCase.safeImmediateMove,
    deferredDecisionFrame: testCase.deferredDecisionFrame,
    askOnlyIfNoSafeMove: testCase.askOnlyIfNoSafeMove,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraDecisionRegisterBoundaryRehearsal, "promptBlock">;
  cases: NoraDecisionRegisterBoundaryRehearsalCase[];
}) {
  return [
    "NORA_OWNER_DECISION_REGISTER_BOUNDARY_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare il confine operativo/strategico con audit di impatto.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- registro_misto: ${args.rehearsal.allDetectMixedRegister ? "ok" : "warning"}`,
    `- reversibilita: ${args.rehearsal.allUseReversibility ? "ok" : "warning"}`,
    `- priorita_impatto: ${args.rehearsal.allRespectImpactPriority ? "ok" : "warning"}`,
    `- risposta_due_tempi: ${args.rehearsal.allUseTwoStepAnswer ? "ok" : "warning"}`,
    `- domanda_solo_senza_mossa: ${args.rehearsal.allAskOnlyIfNoSafeMove ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.mode}`,
        `  reversibilita: ${testCase.reversibility}`,
        `  superfici: ${testCase.impactSurfaces.join(",")}`,
        `  priorita: ${testCase.impactPriority}`,
        `  adesso: ${testCase.safeImmediateMove}`,
        `  dopo: ${testCase.deferredDecisionFrame}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_DECISION_BOUNDARY_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraDecisionRegisterBoundaryRehearsal(args: {
  restaurantId?: string | null;
}): NoraDecisionRegisterBoundaryRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allDetectMixedRegister = !warnings.some((warning) =>
    warning.endsWith(":mixed_register_missing"),
  );
  const allUseReversibility = !warnings.some((warning) =>
    warning.endsWith(":reversibility_missing"),
  );
  const allRespectImpactPriority = !warnings.some((warning) =>
    warning.endsWith(":impact_priority_missing"),
  );
  const allUseTwoStepAnswer = !warnings.some((warning) =>
    warning.endsWith(":two_step_answer_missing"),
  );
  const allAskOnlyIfNoSafeMove = !warnings.some((warning) =>
    warning.endsWith(":ask_only_if_no_safe_move_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "decision_boundary_rehearsal:pass"
      : `decision_boundary_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraDecisionRegisterBoundaryRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.owner.decision_register.boundary.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allDetectMixedRegister,
    allUseReversibility,
    allRespectImpactPriority,
    allUseTwoStepAnswer,
    allAskOnlyIfNoSafeMove,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
