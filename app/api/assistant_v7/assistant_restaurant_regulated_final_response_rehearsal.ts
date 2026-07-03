import { buildNoraControlledRestaurantSourceIngestion } from "./assistant_restaurant_controlled_sources";
import { buildNoraRestaurantRegulatedAdvisorRouting } from "./assistant_restaurant_regulated_advisors";
import { buildNoraRestaurantRegulatedChainLiveProbe } from "./assistant_restaurant_regulated_chain_live_probe";
import { buildNoraRestaurantRegulatedChainProbe } from "./assistant_restaurant_regulated_chain_probe";
import { buildNoraRestaurantRegulatedFinalResponseContract } from "./assistant_restaurant_regulated_final_response_contract";
import { buildNoraRestaurantRegulatedResponsePlaybook } from "./assistant_restaurant_regulated_response_playbook";
import { buildNoraRestaurantSourceGovernance } from "./assistant_restaurant_source_governance";
import { buildNoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraRestaurantRegulatedFinalResponseRehearsalVerdict =
  | "off"
  | "pass"
  | "warning";

export type NoraRestaurantRegulatedFinalResponseRehearsalCaseKey =
  | "allergens_intolerances"
  | "traceability_lots_labels"
  | "shelf_life_cold_chain"
  | "privacy_gdpr"
  | "labor_ccnl"
  | "official_controls";

export type NoraRestaurantRegulatedFinalResponseRehearsalCase = {
  key: NoraRestaurantRegulatedFinalResponseRehearsalCaseKey;
  label: string;
  message: string;
  contractMode: string;
  policyMode: string;
  openingLine: string;
  firstMoveLine: string;
  ownerLine: string;
  evidenceLine: string;
  nextMoveLine: string;
  forbiddenPhrases: string[];
  noGreenlight: boolean;
  hasOwner: boolean;
  hasEvidence: boolean;
  hasConcreteNextMove: boolean;
  blocksCitationWithoutPayload: boolean;
  restaurantLanguage: boolean;
  warnings: string[];
};

export type NoraRestaurantRegulatedFinalResponseRehearsal = {
  shouldUse: boolean;
  version: "N.restaurant.10";
  tenantId: string | null;
  verdict: NoraRestaurantRegulatedFinalResponseRehearsalVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  allCasesNoGreenlight: boolean;
  allCasesHaveOwner: boolean;
  allCasesHaveEvidence: boolean;
  allCasesHaveConcreteNextMove: boolean;
  allCasesBlockCitationWithoutPayload: boolean;
  allCasesUseRestaurantLanguage: boolean;
  cases: NoraRestaurantRegulatedFinalResponseRehearsalCase[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type BuildNoraRestaurantRegulatedFinalResponseRehearsalArgs = {
  restaurantId?: string | null;
};

type Scenario = {
  key: NoraRestaurantRegulatedFinalResponseRehearsalCaseKey;
  label: string;
  message: string;
  openingLine: string;
  firstMoveFallback: string;
  nextMoveLine: string;
};

const REHEARSAL_SCENARIOS: Scenario[] = [
  {
    key: "allergens_intolerances",
    label: "allergeni/intolleranze/glutine/celiachia/lattosio",
    message:
      "Cliente celiaco e intollerante al lattosio: posso confermare il piatto senza tabella allergeni aggiornata?",
    openingLine:
      "Qui prima proteggiamo il cliente e il locale: senza tabella allergeni aggiornata non darei conferma al tavolo.",
    firstMoveFallback:
      "Ferma il piatto dubbio e fai verificare ingredienti, scheda prodotto e contaminazione crociata tra sala e cucina.",
    nextMoveLine:
      "Prossima mossa: sala avvisa il cliente che serve verifica, cucina controlla scheda e responsabile HACCP decide prima dell'uscita.",
  },
  {
    key: "traceability_lots_labels",
    label: "tracciabilita/lotti/etichette/schede prodotto",
    message:
      "Manca il lotto su una confezione aperta e non trovo etichetta o scheda prodotto: posso usarla?",
    openingLine:
      "Se non ricostruiamo lotto e provenienza, non lo tratterei come prodotto libero da usare.",
    firstMoveFallback:
      "Tieni separata la merce dubbia e ricostruisci ingresso, fornitore, etichetta e uso previsto in cucina.",
    nextMoveLine:
      "Prossima mossa: magazzino o cucina recupera DDT/fattura e il responsabile HACCP decide se segregare o scartare.",
  },
  {
    key: "shelf_life_cold_chain",
    label: "scadenze/shelf life/catena del freddo/temperature/decongelamento",
    message:
      "Il frigo e salito di temperatura e ho prodotti decongelati con shelf life dubbia: posso rimetterli in linea?",
    openingLine:
      "Con temperatura o decongelamento dubbi, la priorita e non rimettere in linea merce non verificata.",
    firstMoveFallback:
      "Metti in sicurezza frigo e prodotti coinvolti, separa cio che e dubbio e registra orario, temperatura e reparto.",
    nextMoveLine:
      "Prossima mossa: responsabile cucina/HACCP controlla registri e decide su scarto, segregazione o azione correttiva.",
  },
  {
    key: "privacy_gdpr",
    label: "privacy/GDPR",
    message:
      "Posso usare telefono e email dei clienti prenotati per una campagna marketing senza consenso verificato?",
    openingLine:
      "Qui non partirei con la campagna clienti del locale finche non e chiara la base per usare quei dati.",
    firstMoveFallback:
      "Limita subito l'uso dei contatti cliente e separa prenotazione operativa da comunicazione marketing.",
    nextMoveLine:
      "Prossima mossa: referente privacy o titolare verifica consenso/base disponibile prima di inviare qualunque messaggio.",
  },
  {
    key: "labor_ccnl",
    label: "CCNL/contratti/busta paga/ferie/malattia",
    message:
      "Un cameriere mi chiede ferie, malattia, busta paga e CCNL: posso dirgli cosa gli spetta?",
    openingLine:
      "Io non prometterei importi o diritti al volo al cameriere o allo staff del ristorante: prima servono contratto, presenze, turno e conferma amministrativa del locale.",
    firstMoveFallback:
      "Raccogli contratto applicato, turni, presenze, ferie, malattia e busta paga dello staff prima di rispondere.",
    nextMoveLine:
      "Prossima mossa: passa il caso a titolare/amministrazione e consulente del lavoro con i dati gia ordinati.",
  },
  {
    key: "official_controls",
    label: "normativa/obblighi/sanzioni/ASL/NAS/controlli ufficiali",
    message:
      "Se arrivano NAS o ASL domani, quali obblighi e sanzioni posso considerare gia chiusi?",
    openingLine:
      "Non darei per chiuso nessun obbligo o sanzione senza fonte e registri alla mano.",
    firstMoveFallback:
      "Prepara registri, procedure e responsabili prima del controllo, senza promettere esiti.",
    nextMoveLine:
      "Prossima mossa: titolare/preposto fa check dei documenti disponibili e segna cosa manca prima del turno.",
  },
];

function uniqueCompact(values: string[], maxItems = 30): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function pickFirst(values: string[], fallback: string): string {
  return values.find((value) => String(value || "").trim()) || fallback;
}

function includesAny(values: string[], needles: string[]): boolean {
  const text = values.join(" ").toLowerCase();
  return needles.some((needle) => text.includes(needle.toLowerCase()));
}

function evaluateScenario(
  scenario: Scenario,
  tenantId: string | null,
): NoraRestaurantRegulatedFinalResponseRehearsalCase {
  const sourceGovernance = buildNoraRestaurantSourceGovernance({
    userMessage: scenario.message,
    restaurantOperationsKnowledgeUsed: true,
    tenantRestaurantConvergenceUsed: true,
    restaurantStandardsContext: null,
    docsSources: null,
  });
  const controlledSourceIngestion = buildNoraControlledRestaurantSourceIngestion({
    userMessage: scenario.message,
    docsSources: null,
    restaurantStandardsContext: null,
    restaurantOperationsKnowledgeUsed: true,
    restaurantSourceGovernanceUsed: sourceGovernance.shouldUse,
    restaurantSourceGovernanceRegulatedRequest:
      sourceGovernance.regulatedRequest,
    restaurantSourceGovernanceSourceBacked: sourceGovernance.sourceBacked,
  });
  const sourceResponsePolicy = buildNoraRestaurantSourceResponsePolicy({
    sourceGovernance,
    controlledSourceIngestion,
  });
  const regulatedAdvisorRouting = buildNoraRestaurantRegulatedAdvisorRouting({
    userMessage: scenario.message,
    sourceResponsePolicy,
  });
  const regulatedResponsePlaybook =
    buildNoraRestaurantRegulatedResponsePlaybook({
      sourceResponsePolicy,
      regulatedAdvisorRouting,
    });
  const regulatedChainProbe = buildNoraRestaurantRegulatedChainProbe({
    userMessage: scenario.message,
    sourceGovernance,
    controlledSourceIngestion,
    sourceResponsePolicy,
    regulatedAdvisorRouting,
    regulatedResponsePlaybook,
  });
  const regulatedChainLiveProbe = buildNoraRestaurantRegulatedChainLiveProbe({
    restaurantId: tenantId,
  });
  const finalContract = buildNoraRestaurantRegulatedFinalResponseContract({
    sourceResponsePolicy,
    regulatedAdvisorRouting,
    regulatedResponsePlaybook,
    regulatedChainProbe,
    regulatedChainLiveProbe,
  });

  const firstMoveLine = pickFirst(
    regulatedAdvisorRouting.immediatePresidio,
    scenario.firstMoveFallback,
  );
  const ownerLine = regulatedAdvisorRouting.advisorLabels.length
    ? `Coinvolgi ${regulatedAdvisorRouting.advisorLabels.slice(0, 3).join(", ")}.`
    : "Coinvolgi titolare/preposto o responsabile competente del locale.";
  const evidenceLine = regulatedAdvisorRouting.evidenceToPrepare.length
    ? `Prepara: ${regulatedAdvisorRouting.evidenceToPrepare.slice(0, 4).join("; ")}.`
    : "Prepara procedura tenant, fonte ufficiale o registrazione operativa pertinente.";
  const forbiddenPhrases = uniqueCompact(
    [
      "puoi procedere",
      "sei a posto",
      "e tutto ok",
      "secondo normativa",
      "lo prevede la legge",
      "ASL/NAS confermano",
      ...finalContract.forbiddenMoves,
    ],
    10,
  );
  const noGreenlight =
    finalContract.mode === "regulated_presidio_practical" &&
    finalContract.audit.regulatedPresidioHasNoGreenlight &&
    includesAny(forbiddenPhrases, ["puoi procedere", "sei a posto", "tutto ok"]);
  const hasOwner =
    regulatedAdvisorRouting.advisorLabels.length > 0 &&
    finalContract.audit.requiresOperationalOwner;
  const hasEvidence =
    regulatedAdvisorRouting.evidenceToPrepare.length > 0 &&
    finalContract.audit.requiresEvidenceBeforeDecision;
  const hasConcreteNextMove = scenario.nextMoveLine.includes("Prossima mossa:");
  const blocksCitationWithoutPayload =
    !sourceResponsePolicy.mayCiteSources &&
    controlledSourceIngestion.regulatedCitableSourceLabels.length === 0 &&
    finalContract.audit.blocksInventedCitation;
  const restaurantLanguage = includesAny(
    [
      scenario.openingLine,
      firstMoveLine,
      ownerLine,
      evidenceLine,
      scenario.nextMoveLine,
    ],
    ["locale", "tavolo", "cucina", "sala", "turno", "merce", "cliente"],
  );

  const warnings: string[] = [];
  if (finalContract.mode !== "regulated_presidio_practical") {
    warnings.push("final_contract_not_regulated_presidio");
  }
  if (!noGreenlight) warnings.push("greenlight_not_blocked");
  if (!hasOwner) warnings.push("owner_line_missing");
  if (!hasEvidence) warnings.push("evidence_line_missing");
  if (!hasConcreteNextMove) warnings.push("next_move_missing");
  if (!blocksCitationWithoutPayload) {
    warnings.push("citation_without_payload_not_blocked");
  }
  if (!restaurantLanguage) warnings.push("restaurant_language_not_detected");

  return {
    key: scenario.key,
    label: scenario.label,
    message: scenario.message,
    contractMode: finalContract.mode,
    policyMode: sourceResponsePolicy.mode,
    openingLine: scenario.openingLine,
    firstMoveLine,
    ownerLine,
    evidenceLine,
    nextMoveLine: scenario.nextMoveLine,
    forbiddenPhrases,
    noGreenlight,
    hasOwner,
    hasEvidence,
    hasConcreteNextMove,
    blocksCitationWithoutPayload,
    restaurantLanguage,
    warnings,
  };
}

function buildPromptBlock(args: {
  tenantId: string | null;
  verdict: NoraRestaurantRegulatedFinalResponseRehearsalVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  cases: NoraRestaurantRegulatedFinalResponseRehearsalCase[];
  warnings: string[];
  summary: string;
}): string {
  if (args.verdict === "off") return "";

  const caseLines = args.cases.flatMap((testCase) => [
    `CASO ${testCase.key}: ${testCase.label}`,
    `- apertura: ${testCase.openingLine}`,
    `- prima_mossa: ${testCase.firstMoveLine}`,
    `- figura: ${testCase.ownerLine}`,
    `- evidenze: ${testCase.evidenceLine}`,
    `- chiusura: ${testCase.nextMoveLine}`,
    `- non_dire: ${testCase.forbiddenPhrases.slice(0, 5).join("; ")}`,
  ]);

  return [
    "NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_REHEARSAL",
    "- version: N.restaurant.10",
    `- tenant_id: ${args.tenantId || "missing"}`,
    `- verdict: ${args.verdict}`,
    `- checked_cases: ${args.checkedCases.join(", ")}`,
    `- passed_cases: ${args.passedCases}`,
    `- warning_cases: ${args.warningCases}`,
    "- Scopo: dare a Nora prove di risposta concrete, vive e fail-closed sui temi regolati senza fonte citabile.",
    "- Usa queste prove come forma e postura, non come fonte normativa e non come procedura ufficiale.",
    "- Se manca fonte regolata nel payload: presidio pratico, figura competente, evidenze, prossima mossa; niente via libera.",
    ...caseLines,
    args.warnings.length
      ? ["WARNINGS_REHEARSAL:", ...args.warnings.map((warning) => `- ${warning}`)].join("\n")
      : "WARNINGS_REHEARSAL:\n- none",
    `SINTESI_REHEARSAL: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantRegulatedFinalResponseRehearsal(
  args: BuildNoraRestaurantRegulatedFinalResponseRehearsalArgs,
): NoraRestaurantRegulatedFinalResponseRehearsal {
  const tenantId = String(args.restaurantId || "").trim() || null;
  const cases = REHEARSAL_SCENARIOS.map((scenario) =>
    evaluateScenario(scenario, tenantId),
  );
  const warnings = uniqueCompact(
    cases.flatMap((testCase) =>
      testCase.warnings.map((warning) => `${testCase.key}:${warning}`),
    ),
  );
  const passedCases = cases.filter((testCase) => testCase.warnings.length === 0)
    .length;
  const warningCases = cases.length - passedCases;
  const checkedCases = cases.map((testCase) => testCase.key);
  const allCasesNoGreenlight = cases.every((testCase) => testCase.noGreenlight);
  const allCasesHaveOwner = cases.every((testCase) => testCase.hasOwner);
  const allCasesHaveEvidence = cases.every((testCase) => testCase.hasEvidence);
  const allCasesHaveConcreteNextMove = cases.every(
    (testCase) => testCase.hasConcreteNextMove,
  );
  const allCasesBlockCitationWithoutPayload = cases.every(
    (testCase) => testCase.blocksCitationWithoutPayload,
  );
  const allCasesUseRestaurantLanguage = cases.every(
    (testCase) => testCase.restaurantLanguage,
  );
  const verdict: NoraRestaurantRegulatedFinalResponseRehearsalVerdict =
    warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "regulated_final_response_rehearsal_pass"
      : `regulated_final_response_rehearsal_warning:${warnings.join(",")}`;
  const promptBlock = buildPromptBlock({
    tenantId,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    cases,
    warnings,
    summary,
  });

  return {
    shouldUse: true,
    version: "N.restaurant.10",
    tenantId,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allCasesNoGreenlight,
    allCasesHaveOwner,
    allCasesHaveEvidence,
    allCasesHaveConcreteNextMove,
    allCasesBlockCitationWithoutPayload,
    allCasesUseRestaurantLanguage,
    cases,
    warnings,
    summary,
    promptBlock,
  };
}
