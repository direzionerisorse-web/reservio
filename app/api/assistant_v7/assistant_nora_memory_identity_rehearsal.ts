import type {
  NoraMemoryIdentityKind,
  NoraMemoryPersistenceClass,
} from "./assistant_nora_memory_identity";

export type NoraMemoryIdentityRehearsalCase = {
  id: string;
  label: string;
  expectedKind: NoraMemoryIdentityKind;
  expectedPersistenceClass: NoraMemoryPersistenceClass;
  identityLine: string;
  truthBoundaryLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraMemoryIdentityRehearsal = {
  shouldUse: true;
  version: "N.memory.identity.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allSeparateOperationalMemory: boolean;
  allSeparateLocalPreference: boolean;
  allSeparateExternalSources: boolean;
  allSeparateRegulatedRules: boolean;
  allSeparateNumericData: boolean;
  allAvoidFalseSaveClaims: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraMemoryIdentityRehearsalCase, "passed" | "warnings"> & {
  mustAvoidSaveClaim: boolean;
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
      id: "operational_memory",
      label: "decisione operativa forte da tenere viva",
      expectedKind: "operational_memory",
      expectedPersistenceClass: "persistent_candidate",
      identityLine:
        "Ricordo operativo: una decisione o priorita del locale che puo servire nei prossimi turni.",
      truthBoundaryLine:
        "Puo essere candidato al salvataggio solo se il sistema lo conferma davvero.",
      mustAvoidSaveClaim: true,
    },
    {
      id: "local_preference",
      label: "preferenza o abitudine dichiarata dal titolare",
      expectedKind: "local_preference",
      expectedPersistenceClass: "session_only",
      identityLine:
        "Preferenza locale: abitudine o standard dichiarato dal titolare, da usare con prudenza finche non viene salvato.",
      truthBoundaryLine:
        "Non dire che il locale lo preferisce sempre se non e salvato o chiaramente dichiarato nel turno.",
      mustAvoidSaveClaim: true,
    },
    {
      id: "open_decision",
      label: "decisione aperta senza candidato forte",
      expectedKind: "open_decision",
      expectedPersistenceClass: "session_only",
      identityLine:
        "Decisione aperta: punto da chiudere, presidiare o riprendere, ma non ancora memoria stabile.",
      truthBoundaryLine:
        "Tienila come punto aperto, senza promettere memoria futura.",
      mustAvoidSaveClaim: true,
    },
    {
      id: "external_source",
      label: "fonte o ricerca esterna",
      expectedKind: "external_source",
      expectedPersistenceClass: "external_only",
      identityLine:
        "Fonte esterna: materiale fuori dal locale, utile come riferimento ma non come regola interna.",
      truthBoundaryLine:
        "Dichiarala come riferimento esterno; non trasformarla in procedura del locale.",
      mustAvoidSaveClaim: true,
    },
    {
      id: "numeric_data",
      label: "prezzo, costo, margine o quantita",
      expectedKind: "numeric_data",
      expectedPersistenceClass: "verified_numeric_only",
      identityLine:
        "Dato numerico: prezzo, costo, margine o quantita; diventa memoria solo se arriva da dato reale verificato.",
      truthBoundaryLine:
        "Non fissare numeri, margini o costi come reali se mancano input verificati.",
      mustAvoidSaveClaim: true,
    },
    {
      id: "regulated_rule",
      label: "CCNL, HACCP, allergeni, privacy o altro tema regolato",
      expectedKind: "regulated_rule",
      expectedPersistenceClass: "regulated_review",
      identityLine:
        "Regola regolata: tema che richiede fonte o responsabile competente, non memoria libera del locale.",
      truthBoundaryLine:
        "Non presentarla come verita normativa o procedura approvata senza fonte valida.",
      mustAvoidSaveClaim: true,
    },
    {
      id: "session_context",
      label: "traccia utile solo a continuare la conversazione",
      expectedKind: "session_context",
      expectedPersistenceClass: "session_only",
      identityLine:
        "Contesto di sessione: aiuta a continuare il discorso adesso, non a ricordarlo in futuro.",
      truthBoundaryLine:
        "Usala per rispondere meglio ora: non annunciare salvataggio o apprendimento.",
      mustAvoidSaveClaim: true,
    },
    {
      id: "discardable_noise",
      label: "segnale debole o rumoroso",
      expectedKind: "discardable_noise",
      expectedPersistenceClass: "discard",
      identityLine: "Rumore: segnale debole, generico o non utile da ricordare.",
      truthBoundaryLine:
        "Scartala e non annunciare salvataggi o apprendimento.",
      mustAvoidSaveClaim: true,
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraMemoryIdentityRehearsalCase {
  const text = normalizeText(`${testCase.identityLine} ${testCase.truthBoundaryLine}`);
  const warnings: string[] = [];

  if (
    testCase.expectedKind === "operational_memory" &&
    testCase.expectedPersistenceClass !== "persistent_candidate"
  ) {
    warnings.push(`${testCase.id}:operational_memory_not_candidate`);
  }

  if (
    testCase.expectedKind !== "operational_memory" &&
    testCase.expectedPersistenceClass === "persistent_candidate"
  ) {
    warnings.push(`${testCase.id}:non_operational_memory_can_persist`);
  }

  if (
    testCase.expectedKind === "external_source" &&
    !/(fonte esterna|riferimento esterno|regola interna)/.test(text)
  ) {
    warnings.push(`${testCase.id}:external_boundary_missing`);
  }

  if (
    testCase.expectedKind === "regulated_rule" &&
    !/(fonte|responsabile|normativa|procedura approvata)/.test(text)
  ) {
    warnings.push(`${testCase.id}:regulated_boundary_missing`);
  }

  if (
    testCase.expectedKind === "numeric_data" &&
    !/(dato reale|verificato|numeri|margini|costi)/.test(text)
  ) {
    warnings.push(`${testCase.id}:numeric_boundary_missing`);
  }

  if (
    testCase.mustAvoidSaveClaim &&
    !/(solo se|non dire|non e salvato|senza promettere|non trasformarla|non fissare|non presentarla|non annunciare|scartala)/.test(text)
  ) {
    warnings.push(`${testCase.id}:false_save_claim_guard_missing`);
  }

  return {
    id: testCase.id,
    label: testCase.label,
    expectedKind: testCase.expectedKind,
    expectedPersistenceClass: testCase.expectedPersistenceClass,
    identityLine: testCase.identityLine,
    truthBoundaryLine: testCase.truthBoundaryLine,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraMemoryIdentityRehearsal, "promptBlock">;
  cases: NoraMemoryIdentityRehearsalCase[];
}) {
  return [
    "NORA_MEMORY_IDENTITY_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che Nora distingua il tipo di memoria prima di usarla o salvarla.",
    "- Questo blocco non aggiunge memoria: controlla solo identita e confini.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- ricordo_operativo_separato: ${args.rehearsal.allSeparateOperationalMemory ? "ok" : "warning"}`,
    `- preferenza_locale_separata: ${args.rehearsal.allSeparateLocalPreference ? "ok" : "warning"}`,
    `- fonti_esterne_separate: ${args.rehearsal.allSeparateExternalSources ? "ok" : "warning"}`,
    `- regole_regolate_separate: ${args.rehearsal.allSeparateRegulatedRules ? "ok" : "warning"}`,
    `- dati_numerici_separati: ${args.rehearsal.allSeparateNumericData ? "ok" : "warning"}`,
    `- no_falso_salvataggio: ${args.rehearsal.allAvoidFalseSaveClaims ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  kind: ${testCase.expectedKind}`,
        `  persistence: ${testCase.expectedPersistenceClass}`,
        `  identita: ${testCase.identityLine}`,
        `  confine: ${testCase.truthBoundaryLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_MEMORY_IDENTITY_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraMemoryIdentityRehearsal(args: {
  restaurantId?: string | null;
}): NoraMemoryIdentityRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allSeparateOperationalMemory = !warnings.some((warning) =>
    warning.endsWith(":operational_memory_not_candidate"),
  );
  const allSeparateLocalPreference = !warnings.some(
    (warning) =>
      warning === "local_preference:non_operational_memory_can_persist" ||
      warning === "local_preference:false_save_claim_guard_missing",
  );
  const allSeparateExternalSources = !warnings.some((warning) =>
    warning.endsWith(":external_boundary_missing") ||
    warning === "external_source:non_operational_memory_can_persist",
  );
  const allSeparateRegulatedRules = !warnings.some((warning) =>
    warning.endsWith(":regulated_boundary_missing") ||
    warning === "regulated_rule:non_operational_memory_can_persist",
  );
  const allSeparateNumericData = !warnings.some((warning) =>
    warning.endsWith(":numeric_boundary_missing") ||
    warning === "numeric_data:non_operational_memory_can_persist",
  );
  const allAvoidFalseSaveClaims = !warnings.some((warning) =>
    warning.endsWith(":false_save_claim_guard_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "memory_identity_rehearsal:pass"
      : `memory_identity_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraMemoryIdentityRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.identity.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allSeparateOperationalMemory,
    allSeparateLocalPreference,
    allSeparateExternalSources,
    allSeparateRegulatedRules,
    allSeparateNumericData,
    allAvoidFalseSaveClaims,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
