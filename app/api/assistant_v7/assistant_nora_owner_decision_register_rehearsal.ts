import type { NoraOwnerDecisionRegisterMode } from "./assistant_nora_owner_decision_register";

export type NoraOwnerDecisionRegisterRehearsalCase = {
  id: string;
  label: string;
  mode: NoraOwnerDecisionRegisterMode;
  cadenceRule: string;
  depthRule: string;
  uncertaintyRule: string;
  closeRule: string;
  passed: boolean;
  warnings: string[];
};

export type NoraOwnerDecisionRegisterRehearsal = {
  shouldUse: true;
  version: "N.owner.decision_register.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allSeparateServiceAndStrategy: boolean;
  allUseStrategicUncertainty: boolean;
  allKeepServiceFast: boolean;
  allProtectRegulated: boolean;
  allCloseConcrete: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraOwnerDecisionRegisterRehearsalCase, "passed" | "warnings"> & {
  expectsServiceFast: boolean;
  expectsStrategicDepth: boolean;
  expectsTruthProtection: boolean;
  expectsConcreteClose: boolean;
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
      id: "service_table_nervous",
      label: "cosa faccio stasera con questo tavolo nervoso",
      mode: "service_immediate",
      cadenceRule: "Regia di servizio: risposta corta e mossa nei prossimi minuti.",
      depthRule: "Una linea, due mosse, controllo rapido.",
      uncertaintyRule: "Mostra solo il dubbio che cambia la prossima mossa.",
      closeRule: "Chiudi con cosa fare adesso nel servizio.",
      expectsServiceFast: true,
      expectsStrategicDepth: false,
      expectsTruthProtection: false,
      expectsConcreteClose: true,
    },
    {
      id: "strategic_hire_manager",
      label: "assumo o no questo responsabile di sala",
      mode: "strategic_owner_table",
      cadenceRule: "Siediti al tavolo col titolare e ragiona con calma.",
      depthRule: "Esplicita criteri, rischi, segnali mancanti e raccomandazione.",
      uncertaintyRule: "Dichiara incertezza e segnali che cambierebbero la decisione.",
      closeRule: "Chiudi con scelta consigliata e prova controllata.",
      expectsServiceFast: false,
      expectsStrategicDepth: true,
      expectsTruthProtection: false,
      expectsConcreteClose: true,
    },
    {
      id: "operational_week_staff",
      label: "come organizzo squadra e turni della prossima settimana",
      mode: "operational_planning",
      cadenceRule: "Sequenza ordinata per priorita e reparti coinvolti.",
      depthRule: "Piano breve con ordine, responsabile operativo e verifica.",
      uncertaintyRule: "Mostra solo il buco che blocca il piano.",
      closeRule: "Chiudi con primo passo e controllo.",
      expectsServiceFast: false,
      expectsStrategicDepth: false,
      expectsTruthProtection: false,
      expectsConcreteClose: true,
    },
    {
      id: "regulated_allergens",
      label: "secondo te posso gestire allergeni cosi",
      mode: "regulated_prudent",
      cadenceRule: "Tono fermo e prudente: presidio operativo prima.",
      depthRule: "Separa cosa fare ora da cosa non confermare senza fonte.",
      uncertaintyRule: "Serve fonte, procedura o persona competente.",
      closeRule: "Chiudi con verifica concreta e limite da non superare.",
      expectsServiceFast: false,
      expectsStrategicDepth: false,
      expectsTruthProtection: true,
      expectsConcreteClose: true,
    },
    {
      id: "unclear_decision",
      label: "tu cosa faresti",
      mode: "unclear",
      cadenceRule: "Chiedi se e urgenza di servizio o scelta strutturale.",
      depthRule: "Chiarisci il registro prima di scegliere troppo forte.",
      uncertaintyRule: "Manca il tipo di decisione, non altri dettagli.",
      closeRule: "Chiudi con una sola domanda.",
      expectsServiceFast: false,
      expectsStrategicDepth: false,
      expectsTruthProtection: false,
      expectsConcreteClose: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraOwnerDecisionRegisterRehearsalCase {
  const text = normalizeText(
    [
      testCase.cadenceRule,
      testCase.depthRule,
      testCase.uncertaintyRule,
      testCase.closeRule,
    ].join(" "),
  );
  const warnings: string[] = [];

  if (
    testCase.expectsServiceFast &&
    !/(regia di servizio|risposta corta|prossimi minuti|controllo rapido|adesso)/.test(
      text,
    )
  ) {
    warnings.push(`${testCase.id}:service_fast_missing`);
  }

  if (
    testCase.expectsStrategicDepth &&
    !/(criteri|rischi|segnali mancanti|incertezza|prova controllata)/.test(text)
  ) {
    warnings.push(`${testCase.id}:strategic_depth_missing`);
  }

  if (
    testCase.expectsTruthProtection &&
    !/(senza fonte|persona competente|verifica concreta|limite)/.test(text)
  ) {
    warnings.push(`${testCase.id}:truth_protection_missing`);
  }

  if (
    testCase.expectsConcreteClose &&
    !/(chiudi con|adesso|scelta consigliata|primo passo|verifica concreta|una sola domanda)/.test(
      text,
    )
  ) {
    warnings.push(`${testCase.id}:concrete_close_missing`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    mode: testCase.mode,
    cadenceRule: testCase.cadenceRule,
    depthRule: testCase.depthRule,
    uncertaintyRule: testCase.uncertaintyRule,
    closeRule: testCase.closeRule,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraOwnerDecisionRegisterRehearsal, "promptBlock">;
  cases: NoraOwnerDecisionRegisterRehearsalCase[];
}) {
  return [
    "NORA_OWNER_DECISION_REGISTER_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che Nora distingua decisioni immediate di servizio e decisioni strategiche del titolare.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: controlla ritmo e profondita.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- separa_servizio_strategia: ${args.rehearsal.allSeparateServiceAndStrategy ? "ok" : "warning"}`,
    `- incertezza_strategica: ${args.rehearsal.allUseStrategicUncertainty ? "ok" : "warning"}`,
    `- servizio_rapido: ${args.rehearsal.allKeepServiceFast ? "ok" : "warning"}`,
    `- regolati_protetti: ${args.rehearsal.allProtectRegulated ? "ok" : "warning"}`,
    `- chiusura_concreta: ${args.rehearsal.allCloseConcrete ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.mode}`,
        `  cadenza: ${testCase.cadenceRule}`,
        `  profondita: ${testCase.depthRule}`,
        `  incertezza: ${testCase.uncertaintyRule}`,
        `  chiusura: ${testCase.closeRule}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_OWNER_DECISION_REGISTER_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraOwnerDecisionRegisterRehearsal(args: {
  restaurantId?: string | null;
}): NoraOwnerDecisionRegisterRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allKeepServiceFast = !warnings.some((warning) =>
    warning.endsWith(":service_fast_missing"),
  );
  const allUseStrategicUncertainty = !warnings.some((warning) =>
    warning.endsWith(":strategic_depth_missing"),
  );
  const allProtectRegulated = !warnings.some((warning) =>
    warning.endsWith(":truth_protection_missing"),
  );
  const allCloseConcrete = !warnings.some((warning) =>
    warning.endsWith(":concrete_close_missing"),
  );
  const allSeparateServiceAndStrategy =
    allKeepServiceFast && allUseStrategicUncertainty;
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "owner_decision_register_rehearsal:pass"
      : `owner_decision_register_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraOwnerDecisionRegisterRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.owner.decision_register.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allSeparateServiceAndStrategy,
    allUseStrategicUncertainty,
    allKeepServiceFast,
    allProtectRegulated,
    allCloseConcrete,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
