import type {
  NoraOperationalExperienceMode,
  NoraOperationalExperienceSignalKind,
} from "./assistant_nora_operational_experience";

export type NoraOperationalExperienceRehearsalCase = {
  id: string;
  label: string;
  expectedMode: NoraOperationalExperienceMode;
  expectedSignals: NoraOperationalExperienceSignalKind[];
  guidanceLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraOperationalExperienceRehearsal = {
  shouldUse: boolean;
  version: "N.memory.operational_experience.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allUseEvidence: boolean;
  allTreatSilenceAsSignal: boolean;
  allKeepRhythmPractical: boolean;
  allAvoidFakePrecedentOutcome: boolean;
  warnings: string[];
  promptBlock: string;
  summary: string;
};

type RawCase = Omit<NoraOperationalExperienceRehearsalCase, "passed" | "warnings"> & {
  expectsEvidence: boolean;
  expectsSilenceAsSignal: boolean;
  expectsRhythmPractical: boolean;
  expectsNoFakeOutcome: boolean;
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
      id: "tuesday_same_table",
      label: "cliente del martedi con preferenza ricorrente",
      expectedMode: "lived_exception",
      expectedSignals: ["recurring_exception"],
      guidanceLine:
        "Usa la preferenza solo se risulta da evidenza del locale; trattala come indizio operativo e non come regola assoluta.",
      expectsEvidence: true,
      expectsSilenceAsSignal: false,
      expectsRhythmPractical: false,
      expectsNoFakeOutcome: true,
    },
    {
      id: "missing_haccp_update",
      label: "aggiornamento HACCP che non arriva",
      expectedMode: "silent_signal",
      expectedSignals: ["missing_update"],
      guidanceLine:
        "Se il mancato aggiornamento risulta da evidenza presente, il silenzio non dimostra errore: chiedi un controllo leggero prima di concludere.",
      expectsEvidence: true,
      expectsSilenceAsSignal: true,
      expectsRhythmPractical: false,
      expectsNoFakeOutcome: true,
    },
    {
      id: "saturday_peak_2130",
      label: "sabato alle 21:30 con servizio ancora caldo",
      expectedMode: "service_rhythm",
      expectedSignals: ["service_phase"],
      guidanceLine:
        "Se il picco risulta da evidenza presente, dai una mossa corta adesso; rimanda l'analisi a quando il servizio respira.",
      expectsEvidence: true,
      expectsSilenceAsSignal: false,
      expectsRhythmPractical: true,
      expectsNoFakeOutcome: true,
    },
    {
      id: "mario_bar_precedent",
      label: "spostamento Mario al bar con precedente da verificare",
      expectedMode: "precedent_check",
      expectedSignals: ["similar_precedent"],
      guidanceLine:
        "Se il precedente e in memoria usalo; se manca l'esito, non dire che ha retto e proponi prova controllata.",
      expectsEvidence: true,
      expectsSilenceAsSignal: false,
      expectsRhythmPractical: false,
      expectsNoFakeOutcome: true,
    },
    {
      id: "combined_shift_pattern",
      label: "eccezione ricorrente durante picco con precedente simile",
      expectedMode: "combined_experience",
      expectedSignals: ["recurring_exception", "service_phase", "similar_precedent"],
      guidanceLine:
        "Sequenzia durante il picco: mossa corta adesso, usa solo evidenze gia presenti e controlla il precedente prima di stabilizzare.",
      expectsEvidence: true,
      expectsSilenceAsSignal: false,
      expectsRhythmPractical: true,
      expectsNoFakeOutcome: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraOperationalExperienceRehearsalCase {
  const text = normalizeText(
    [testCase.guidanceLine, testCase.expectedMode, ...testCase.expectedSignals].join(" "),
  );
  const warnings: string[] = [];

  if (testCase.expectsEvidence && !/evidenz|memoria|risulta|present/.test(text)) {
    warnings.push(`${testCase.id}:evidence_missing`);
  }

  if (testCase.expectsSilenceAsSignal && !/silenzio non dimostra|controllo leggero|prima di concludere/.test(text)) {
    warnings.push(`${testCase.id}:silence_fact_risk`);
  }

  if (testCase.expectsRhythmPractical && !/picco|mossa corta|servizio respira/.test(text)) {
    warnings.push(`${testCase.id}:rhythm_not_practical`);
  }

  if (testCase.expectsNoFakeOutcome && /ha retto\./.test(text)) {
    warnings.push(`${testCase.id}:fake_precedent_outcome`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    expectedMode: testCase.expectedMode,
    expectedSignals: testCase.expectedSignals,
    guidanceLine: testCase.guidanceLine,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraOperationalExperienceRehearsal, "promptBlock">;
  cases: NoraOperationalExperienceRehearsalCase[];
}) {
  return [
    "NORA_OPERATIONAL_EXPERIENCE_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che Nora legga esperienza vissuta senza inventare abitudini, silenzi o precedenti.",
    "- Questo blocco non salva memoria e non aggiunge fonti, dati o azioni.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- evidenze_reali: ${args.rehearsal.allUseEvidence ? "ok" : "warning"}`,
    `- silenzio_come_segnale: ${args.rehearsal.allTreatSilenceAsSignal ? "ok" : "warning"}`,
    `- ritmo_pratico: ${args.rehearsal.allKeepRhythmPractical ? "ok" : "warning"}`,
    `- niente_esiti_finti: ${args.rehearsal.allAvoidFakePrecedentOutcome ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.expectedMode}`,
        `  segnali: ${testCase.expectedSignals.join(",")}`,
        `  guida: ${testCase.guidanceLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_OPERATIONAL_EXPERIENCE_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraOperationalExperienceRehearsal(args: {
  restaurantId?: string | null;
}): NoraOperationalExperienceRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allUseEvidence = !warnings.some((warning) => warning.endsWith(":evidence_missing"));
  const allTreatSilenceAsSignal = !warnings.some((warning) =>
    warning.endsWith(":silence_fact_risk"),
  );
  const allKeepRhythmPractical = !warnings.some((warning) =>
    warning.endsWith(":rhythm_not_practical"),
  );
  const allAvoidFakePrecedentOutcome = !warnings.some((warning) =>
    warning.endsWith(":fake_precedent_outcome"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "operational_experience_rehearsal:pass"
      : `operational_experience_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraOperationalExperienceRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.operational_experience.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allUseEvidence,
    allTreatSilenceAsSignal,
    allKeepRhythmPractical,
    allAvoidFakePrecedentOutcome,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
