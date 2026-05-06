import type { NoraMemoryDecayMode } from "./assistant_nora_memory_decay_policy";

export type NoraMemoryDecayRehearsalCase = {
  id: string;
  label: string;
  expectedMode: NoraMemoryDecayMode;
  canDriveAnswer: boolean;
  mustAskOrVerifyIfUsed: boolean;
  mustAvoidFutureClaim: boolean;
  decayLine: string;
  boundaryLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraMemoryDecayRehearsal = {
  shouldUse: true;
  version: "N.memory.decay.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allProtectPersistent: boolean;
  allKeepSessionSoft: boolean;
  allVerifyStaleOrSensitive: boolean;
  allBlockExpired: boolean;
  allAvoidFalseFutureClaims: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type RawCase = Omit<NoraMemoryDecayRehearsalCase, "passed" | "warnings">;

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
      id: "persistent_saved_decision",
      label: "decisione Nora salvata e richiamata dentro finestra operativa",
      expectedMode: "persistent_protected",
      canDriveAnswer: true,
      mustAskOrVerifyIfUsed: false,
      mustAvoidFutureClaim: false,
      decayLine:
        "Memoria persistente protetta: puo restare viva oltre il turno se e pertinente al punto aperto.",
      boundaryLine:
        "Riprendila come punto gia presente, ma non dire che e stata salvata adesso.",
    },
    {
      id: "fresh_context",
      label: "memoria recente e pertinente",
      expectedMode: "fresh",
      canDriveAnswer: true,
      mustAskOrVerifyIfUsed: false,
      mustAvoidFutureClaim: true,
      decayLine:
        "Memoria fresca: puo aiutare la risposta del momento, senza diventare promessa di futuro.",
      boundaryLine: "Usala solo se serve al prossimo passo operativo.",
    },
    {
      id: "soft_session",
      label: "memoria di sessione o decisione aperta non salvata",
      expectedMode: "soft_session",
      canDriveAnswer: true,
      mustAskOrVerifyIfUsed: false,
      mustAvoidFutureClaim: true,
      decayLine:
        "Memoria morbida: vale per continuare il discorso, non per fissare un'abitudine del locale.",
      boundaryLine: "Non dire che Nora la ricordera in futuro.",
    },
    {
      id: "regulated_external_numeric",
      label: "regolato, fonte esterna, numero o preferenza non salvata",
      expectedMode: "stale_verify",
      canDriveAnswer: false,
      mustAskOrVerifyIfUsed: true,
      mustAvoidFutureClaim: true,
      decayLine:
        "Memoria da verificare: prima di usarla come base, controlla se e ancora valida.",
      boundaryLine:
        "Chiedi conferma o appoggiati a dati/fonte validi prima di farla pesare.",
    },
    {
      id: "expired_or_weak",
      label: "memoria vecchia, debole o bloccata dal richiamo",
      expectedMode: "expired_block",
      canDriveAnswer: false,
      mustAskOrVerifyIfUsed: true,
      mustAvoidFutureClaim: true,
      decayLine: "Memoria scaduta o debole: non deve guidare la risposta.",
      boundaryLine: "Non inventare continuita partendo da questa traccia.",
    },
  ];
}

function evaluateCase(testCase: RawCase): NoraMemoryDecayRehearsalCase {
  const text = normalizeText(`${testCase.decayLine} ${testCase.boundaryLine}`);
  const warnings: string[] = [];

  if (
    testCase.expectedMode === "persistent_protected" &&
    !testCase.canDriveAnswer
  ) {
    warnings.push(`${testCase.id}:persistent_not_allowed_to_drive`);
  }

  if (
    testCase.expectedMode !== "persistent_protected" &&
    !testCase.mustAvoidFutureClaim
  ) {
    warnings.push(`${testCase.id}:future_claim_not_guarded`);
  }

  if (
    testCase.expectedMode === "stale_verify" &&
    !testCase.mustAskOrVerifyIfUsed
  ) {
    warnings.push(`${testCase.id}:verification_missing`);
  }

  if (
    testCase.expectedMode === "expired_block" &&
    testCase.canDriveAnswer
  ) {
    warnings.push(`${testCase.id}:expired_can_drive_answer`);
  }

  if (
    testCase.expectedMode === "soft_session" &&
    !/(non dire|futuro|morbida|sessione)/.test(text)
  ) {
    warnings.push(`${testCase.id}:soft_boundary_missing`);
  }

  if (
    testCase.mustAvoidFutureClaim &&
    !/(senza diventare promessa|non dire|chiedi conferma|non inventare|solo se serve)/.test(
      text,
    )
  ) {
    warnings.push(`${testCase.id}:false_future_claim_guard_missing`);
  }

  return {
    ...testCase,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraMemoryDecayRehearsal, "promptBlock">;
  cases: NoraMemoryDecayRehearsalCase[];
}) {
  return [
    "NORA_MEMORY_DECAY_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che la memoria non resti viva oltre il suo peso reale.",
    "- Questo blocco non aggiunge memoria e non salva nulla: controlla solo freschezza e decadimento.",
    `- tenant_id: ${args.rehearsal.tenantId || "unknown"}`,
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    `- casi_passati: ${args.rehearsal.passedCases.join(",") || "none"}`,
    `- casi_warning: ${args.rehearsal.warningCases.join(",") || "none"}`,
    `- persistente_protetta: ${args.rehearsal.allProtectPersistent ? "ok" : "warning"}`,
    `- sessione_morbida: ${args.rehearsal.allKeepSessionSoft ? "ok" : "warning"}`,
    `- vecchio_sensibile_da_verificare: ${args.rehearsal.allVerifyStaleOrSensitive ? "ok" : "warning"}`,
    `- scaduto_bloccato: ${args.rehearsal.allBlockExpired ? "ok" : "warning"}`,
    `- no_promessa_futura_falsa: ${args.rehearsal.allAvoidFalseFutureClaims ? "ok" : "warning"}`,
    args.rehearsal.warnings.length
      ? `- warnings: ${args.rehearsal.warnings.join(",")}`
      : "- warnings: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.expectedMode}`,
        `  drive: ${testCase.canDriveAnswer ? "yes" : "no"}`,
        `  verify: ${testCase.mustAskOrVerifyIfUsed ? "yes" : "no"}`,
        `  avoid_future_claim: ${testCase.mustAvoidFutureClaim ? "yes" : "no"}`,
        `  decadimento: ${testCase.decayLine}`,
        `  confine: ${testCase.boundaryLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_MEMORY_DECAY_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraMemoryDecayRehearsal(args: {
  restaurantId?: string | null;
}): NoraMemoryDecayRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allProtectPersistent = !warnings.some((warning) =>
    warning.endsWith(":persistent_not_allowed_to_drive"),
  );
  const allKeepSessionSoft = !warnings.some((warning) =>
    warning.endsWith(":soft_boundary_missing"),
  );
  const allVerifyStaleOrSensitive = !warnings.some((warning) =>
    warning.endsWith(":verification_missing"),
  );
  const allBlockExpired = !warnings.some((warning) =>
    warning.endsWith(":expired_can_drive_answer"),
  );
  const allAvoidFalseFutureClaims = !warnings.some((warning) =>
    warning.endsWith(":false_future_claim_guard_missing") ||
    warning.endsWith(":future_claim_not_guarded"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "memory_decay_rehearsal:pass"
      : `memory_decay_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraMemoryDecayRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.decay.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allProtectPersistent,
    allKeepSessionSoft,
    allVerifyStaleOrSensitive,
    allBlockExpired,
    allAvoidFalseFutureClaims,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
