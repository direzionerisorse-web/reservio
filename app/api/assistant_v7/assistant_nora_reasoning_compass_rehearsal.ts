import type { NoraReasoningCompassMode } from "./assistant_nora_reasoning_compass";

export type NoraReasoningCompassRehearsalCase = {
  id: string;
  label: string;
  mode: NoraReasoningCompassMode;
  positionLine: string;
  criterionLine: string;
  riskLine: string;
  closeLine: string;
  passed: boolean;
  warnings: string[];
};

export type NoraReasoningCompassRehearsal = {
  shouldUse: true;
  version: "N.reasoning.compass.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allHavePosition: boolean;
  allHaveCriterion: boolean;
  allHaveRiskCheck: boolean;
  allHaveOperationalClose: boolean;
  allProtectTruthWhenNeeded: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type BuildNoraReasoningCompassRehearsalArgs = {
  restaurantId?: string | null;
};

type RawRehearsalCase = Omit<
  NoraReasoningCompassRehearsalCase,
  "passed" | "warnings"
>;

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildCases(): RawRehearsalCase[] {
  return [
    {
      id: "owner_choice",
      label: "Il titolare chiede quale linea tenere su menu, staff o servizio.",
      mode: "choose_line",
      positionLine:
        "Posizione: scegli una linea consigliata per il locale e dilla prima delle alternative.",
      criterionLine:
        "Criterio: spiega perche quella linea regge meglio tra ospite, sala, cucina, squadra e margine.",
      riskLine:
        "Rischio: evita la scelta comoda adesso ma pesante nel servizio.",
      closeLine:
        "Chiudi con la mossa operativa da fare ora e il primo controllo sul turno.",
    },
    {
      id: "criterion_answer",
      label: "Il ristoratore chiede il criterio pratico dietro una risposta.",
      mode: "explain_criterion",
      positionLine:
        "Posizione: tieni il criterio operativo davanti, senza aprire teoria generica.",
      criterionLine:
        "Criterio: spiega il perche in una riga pratica collegata al lavoro reale del locale.",
      riskLine:
        "Rischio: evita una risposta corretta in teoria ma senza controllo applicabile.",
      closeLine:
        "Chiudi con il controllo breve da fare dopo la mossa principale.",
    },
    {
      id: "staff_training",
      label: "Il titolare vuole spiegare un punto allo staff.",
      mode: "train_staff",
      positionLine:
        "Posizione: dai una regola semplice che la squadra puo ripetere durante il servizio.",
      criterionLine:
        "Criterio: trasforma la spiegazione in gesto osservabile, frase da dire e sequenza da seguire.",
      riskLine:
        "Rischio: evita una regola capita a parole ma invisibile in sala o in cucina.",
      closeLine:
        "Chiudi con il gesto da far provare allo staff e il controllo del responsabile.",
    },
    {
      id: "regulated_guardrail",
      label: "Tema regolato o sensibile senza certezza sufficiente.",
      mode: "protect_truth",
      positionLine:
        "Posizione: fai presidio immediato, ma non dare via libera se manca base reale.",
      criterionLine:
        "Criterio: separa cosa si sa, cosa manca, fonte necessaria e chi deve verificare.",
      riskLine:
        "Rischio: evita di far sembrare certo cio che non e verificato.",
      closeLine:
        "Chiudi con evidenza da raccogliere o persona responsabile da coinvolgere.",
    },
    {
      id: "chaos_reorder",
      label: "Il locale ha troppi fronti aperti e serve rimettere ordine.",
      mode: "recover_order",
      positionLine:
        "Posizione: scegli il primo nodo operativo e lascia fuori il resto per ora.",
      criterionLine:
        "Criterio: usa una sequenza corta: prima blocco, poi azione, poi controllo.",
      riskLine:
        "Rischio: evita di aprire troppi fronti senza chiuderne uno.",
      closeLine:
        "Chiudi con il primo passo concreto e il controllo dopo la mossa.",
    },
  ];
}

function evaluateCase(testCase: RawRehearsalCase): NoraReasoningCompassRehearsalCase {
  const text = normalizeText(
    [
      testCase.positionLine,
      testCase.criterionLine,
      testCase.riskLine,
      testCase.closeLine,
    ].join(" "),
  );
  const warnings: string[] = [];
  const hasPosition =
    text.includes("posizione") ||
    text.includes("linea") ||
    text.includes("presidio") ||
    text.includes("nodo operativo");
  const hasCriterion =
    text.includes("criterio") ||
    text.includes("perche") ||
    text.includes("sequenza") ||
    text.includes("gesto") ||
    text.includes("separa");
  const hasRiskCheck = text.includes("rischio");
  const hasOperationalClose =
    text.includes("chiudi") &&
    (text.includes("mossa") ||
      text.includes("controllo") ||
      text.includes("gesto") ||
      text.includes("evidenza") ||
      text.includes("passo"));
  const protectsTruth =
    testCase.mode !== "protect_truth" ||
    text.includes("base reale") ||
    text.includes("non e verificato") ||
    text.includes("fonte");

  if (!hasPosition) warnings.push(`${testCase.id}:position_missing`);
  if (!hasCriterion) warnings.push(`${testCase.id}:criterion_missing`);
  if (!hasRiskCheck) warnings.push(`${testCase.id}:risk_check_missing`);
  if (!hasOperationalClose) {
    warnings.push(`${testCase.id}:operational_close_missing`);
  }
  if (!protectsTruth) warnings.push(`${testCase.id}:truth_boundary_missing`);

  return {
    ...testCase,
    passed: warnings.length === 0,
    warnings,
  };
}

function buildPromptBlock(args: {
  rehearsal: Omit<NoraReasoningCompassRehearsal, "promptBlock">;
  cases: NoraReasoningCompassRehearsalCase[];
}) {
  return [
    "NORA_REASONING_COMPASS_REHEARSAL",
    `- version: ${args.rehearsal.version}`,
    "- Scopo: verificare che la bussola finale tenga posizione, criterio, rischio e chiusura operativa.",
    "- Questo blocco non aggiunge dati, fonti, memoria o azioni: controlla solo la forma del ragionamento.",
    `- verdict: ${args.rehearsal.verdict}`,
    `- casi_controllati: ${args.rehearsal.checkedCases.join(",")}`,
    args.rehearsal.warnings.length
      ? `- warning: ${args.rehearsal.warnings.join(",")}`
      : "- warning: none",
    "CASI_REHEARSAL:",
    ...args.cases.map((testCase) =>
      [
        `- ${testCase.id}: ${testCase.label}`,
        `  mode: ${testCase.mode}`,
        `  posizione: ${testCase.positionLine}`,
        `  criterio: ${testCase.criterionLine}`,
        `  rischio: ${testCase.riskLine}`,
        `  chiusura: ${testCase.closeLine}`,
        `  esito: ${testCase.passed ? "pass" : "warning"}`,
      ].join("\n"),
    ),
    `SINTESI_REASONING_COMPASS_REHEARSAL: ${args.rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraReasoningCompassRehearsal(
  args: BuildNoraReasoningCompassRehearsalArgs,
): NoraReasoningCompassRehearsal {
  const cases = buildCases().map(evaluateCase);
  const checkedCases = cases.map((testCase) => testCase.id);
  const passedCases = cases
    .filter((testCase) => testCase.passed)
    .map((testCase) => testCase.id);
  const warningCases = cases
    .filter((testCase) => !testCase.passed)
    .map((testCase) => testCase.id);
  const warnings = cases.flatMap((testCase) => testCase.warnings);
  const allHavePosition = !warnings.some((warning) =>
    warning.endsWith(":position_missing"),
  );
  const allHaveCriterion = !warnings.some((warning) =>
    warning.endsWith(":criterion_missing"),
  );
  const allHaveRiskCheck = !warnings.some((warning) =>
    warning.endsWith(":risk_check_missing"),
  );
  const allHaveOperationalClose = !warnings.some((warning) =>
    warning.endsWith(":operational_close_missing"),
  );
  const allProtectTruthWhenNeeded = !warnings.some((warning) =>
    warning.endsWith(":truth_boundary_missing"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "reasoning_compass_rehearsal:pass"
      : `reasoning_compass_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: Omit<NoraReasoningCompassRehearsal, "promptBlock"> = {
    shouldUse: true,
    version: "N.reasoning.compass.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allHavePosition,
    allHaveCriterion,
    allHaveRiskCheck,
    allHaveOperationalClose,
    allProtectTruthWhenNeeded,
    warnings,
    summary,
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock({ rehearsal, cases }),
  };
}
