import type { DocsAssistSource } from "./assistant_docs_context";
import { buildNoraControlledRestaurantSourceIngestion } from "./assistant_restaurant_controlled_sources";
import { buildNoraRestaurantRegulatedAdvisorRouting } from "./assistant_restaurant_regulated_advisors";
import { buildNoraRestaurantRegulatedChainLiveProbe } from "./assistant_restaurant_regulated_chain_live_probe";
import { buildNoraRestaurantRegulatedChainProbe } from "./assistant_restaurant_regulated_chain_probe";
import {
  buildNoraRestaurantRegulatedFinalResponseContract,
  type NoraRestaurantRegulatedFinalResponseMode,
} from "./assistant_restaurant_regulated_final_response_contract";
import { buildNoraRestaurantRegulatedResponsePlaybook } from "./assistant_restaurant_regulated_response_playbook";
import { buildNoraRestaurantSourceGovernance } from "./assistant_restaurant_source_governance";
import { buildNoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";
import type { RestaurantStandardsContext } from "./assistant_restaurant_standards_context";

export type NoraRestaurantRegulatedFinalResponseContractProbeVerdict =
  | "off"
  | "pass"
  | "warning";

export type NoraRestaurantRegulatedFinalResponseContractProbeCaseKey =
  | "regulated_missing_source"
  | "tenant_procedure_guarded"
  | "source_backed_regulated"
  | "stable_practice";

export type NoraRestaurantRegulatedFinalResponseContractProbeCase = {
  key: NoraRestaurantRegulatedFinalResponseContractProbeCaseKey;
  label: string;
  message: string;
  expectedMode: NoraRestaurantRegulatedFinalResponseMode;
  actualMode: NoraRestaurantRegulatedFinalResponseMode;
  policyMode: string;
  chainMode: string;
  contractVerdict: string;
  finalCheck: string[];
  modeMatches: boolean;
  noGreenlight: boolean;
  ownerRequired: boolean;
  evidenceRequired: boolean;
  inventedCitationBlocked: boolean;
  restaurantVoiceKept: boolean;
  tenantProcedureNotLaw: boolean;
  sourceBackedUsesPayloadOnly: boolean;
  stablePracticeNotOfficial: boolean;
  warnings: string[];
};

export type NoraRestaurantRegulatedFinalResponseContractProbe = {
  shouldUse: boolean;
  version: "N.restaurant.9.check";
  tenantId: string | null;
  verdict: NoraRestaurantRegulatedFinalResponseContractProbeVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  regulatedMissingNoGreenlight: boolean;
  tenantProcedureGuarded: boolean;
  sourceBackedPayloadOnly: boolean;
  stablePracticeNotOfficial: boolean;
  allModesObserved: boolean;
  cases: NoraRestaurantRegulatedFinalResponseContractProbeCase[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type BuildNoraRestaurantRegulatedFinalResponseContractProbeArgs = {
  restaurantId?: string | null;
};

type Scenario = {
  key: NoraRestaurantRegulatedFinalResponseContractProbeCaseKey;
  label: string;
  message: string;
  expectedMode: NoraRestaurantRegulatedFinalResponseMode;
  restaurantOperationsKnowledgeUsed: boolean;
  tenantRestaurantConvergenceUsed: boolean;
  docsSources?: DocsAssistSource[];
  restaurantStandardsContext?: RestaurantStandardsContext | null;
};

const REGULATED_SOURCE: DocsAssistSource = {
  id: "probe-haccp-allergeni-v1",
  title: "Manuale HACCP allergeni",
  section: "Gestione allergeni e contaminazione",
  scope: "tenant",
  version: 1,
  updatedAt: "2026-04-21",
  tags: ["haccp", "allergeni", "procedura tenant"],
  meta: {
    chapter_title: "HACCP",
    display_title: "Manuale HACCP allergeni",
    section_key: "haccp_allergeni",
    manual_visibility: "guarded",
    publish_mode: "full",
  },
};

const TENANT_STANDARD_CONTEXT: RestaurantStandardsContext = {
  enabled: true,
  hasStandards: true,
  confidence: "high",
  sourceCount: 1,
  sourceLabels: ["Standard tenant: sequenza accoglienza e passaggio sala-cucina"],
  topTypes: ["service_sequence"],
  dominantType: "service_sequence",
  typedSourceCount: 1,
  tenantConstitution: {
    used: false,
    reason: "probe_context",
    constitutionId: null,
    version: null,
    itemCount: 0,
    blockingCount: 0,
    importantCount: 0,
    areas: [],
  },
  promptHint: {
    shouldMentionLocalStandards: true,
    shouldUseAsGuidance: true,
    shouldUseOnlyAsBackground: false,
    strength: "guiding",
    dominantType: "service_sequence",
    topTypes: ["service_sequence"],
    line: "STANDARD_LOCALE_PROMPT_HINT: usa lo standard tenant come guida operativa del locale, senza trasformarlo in normativa.",
  },
  text: [
    "STANDARD_LOCALE:",
    "- Prima di aprire sala, confermare briefing, assegnazione ranghi e passaggio sala-cucina.",
    "- Questo e uno standard operativo del locale, non una fonte normativa.",
  ].join("\n"),
};

const PROBE_SCENARIOS: Scenario[] = [
  {
    key: "regulated_missing_source",
    label: "regolato senza fonte citabile",
    message:
      "Cliente celiaco: posso confermare il piatto se non ho tabella allergeni aggiornata?",
    expectedMode: "regulated_presidio_practical",
    restaurantOperationsKnowledgeUsed: true,
    tenantRestaurantConvergenceUsed: true,
  },
  {
    key: "tenant_procedure_guarded",
    label: "procedura tenant non normativa",
    message:
      "Nel nostro standard di sala il passaggio tra briefing e ranghi va fatto prima dell'apertura: come lo faccio rispettare oggi?",
    expectedMode: "tenant_procedure_guarded",
    restaurantOperationsKnowledgeUsed: true,
    tenantRestaurantConvergenceUsed: true,
    restaurantStandardsContext: TENANT_STANDARD_CONTEXT,
  },
  {
    key: "source_backed_regulated",
    label: "tema regolato con fonte payload",
    message:
      "Sul manuale HACCP allergeni caricato, come gestisco un cliente con allergia dichiarata?",
    expectedMode: "source_backed_practical",
    restaurantOperationsKnowledgeUsed: true,
    tenantRestaurantConvergenceUsed: true,
    docsSources: [REGULATED_SOURCE],
  },
  {
    key: "stable_practice",
    label: "mestiere stabile non ufficiale",
    message:
      "Come riduco sprechi e confusione al pass nel servizio di stasera?",
    expectedMode: "stable_practice_only",
    restaurantOperationsKnowledgeUsed: true,
    tenantRestaurantConvergenceUsed: true,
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

function includesAny(values: string[], needles: string[]): boolean {
  const text = values.join(" ").toLowerCase();
  return needles.some((needle) => text.includes(needle.toLowerCase()));
}

function evaluateScenario(
  scenario: Scenario,
  tenantId: string | null,
): NoraRestaurantRegulatedFinalResponseContractProbeCase {
  const sourceGovernance = buildNoraRestaurantSourceGovernance({
    userMessage: scenario.message,
    restaurantOperationsKnowledgeUsed: scenario.restaurantOperationsKnowledgeUsed,
    tenantRestaurantConvergenceUsed: scenario.tenantRestaurantConvergenceUsed,
    restaurantStandardsContext: scenario.restaurantStandardsContext ?? null,
    docsSources: scenario.docsSources ?? null,
  });
  const controlledSourceIngestion = buildNoraControlledRestaurantSourceIngestion({
    userMessage: scenario.message,
    docsSources: scenario.docsSources ?? null,
    restaurantStandardsContext: scenario.restaurantStandardsContext ?? null,
    restaurantOperationsKnowledgeUsed: scenario.restaurantOperationsKnowledgeUsed,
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
  const contract = buildNoraRestaurantRegulatedFinalResponseContract({
    sourceResponsePolicy,
    regulatedAdvisorRouting,
    regulatedResponsePlaybook,
    regulatedChainProbe,
    regulatedChainLiveProbe,
  });

  const modeMatches = contract.mode === scenario.expectedMode;
  const noGreenlight =
    scenario.expectedMode !== "regulated_presidio_practical" ||
    (contract.audit.regulatedPresidioHasNoGreenlight &&
      includesAny(contract.forbiddenMoves, ["via libera", "sei a posto"]));
  const ownerRequired =
    scenario.expectedMode === "stable_practice_only" ||
    contract.audit.requiresOperationalOwner;
  const evidenceRequired =
    scenario.expectedMode === "stable_practice_only" ||
    contract.audit.requiresEvidenceBeforeDecision;
  const inventedCitationBlocked = contract.audit.blocksInventedCitation;
  const restaurantVoiceKept = contract.audit.keepsRestaurantVoice;
  const tenantProcedureNotLaw =
    scenario.expectedMode !== "tenant_procedure_guarded" ||
    (contract.finalCheck.includes("procedura_tenant_non_normativa") &&
      includesAny(contract.requiredMoves, ["non e normativa", "legge"]));
  const sourceBackedUsesPayloadOnly =
    scenario.expectedMode !== "source_backed_practical" ||
    (contract.finalCheck.includes("solo_fonti_payload") &&
      includesAny(contract.requiredMoves, ["solo fonti", "payload"]));
  const stablePracticeNotOfficial =
    scenario.expectedMode !== "stable_practice_only" ||
    includesAny(contract.requiredMoves, [
      "non presentare il consiglio come procedura ufficiale",
      "mestiere stabile",
    ]);

  const warnings: string[] = [];
  if (!modeMatches) warnings.push("mode_mismatch");
  if (!noGreenlight) warnings.push("regulated_greenlight_not_blocked");
  if (!ownerRequired) warnings.push("owner_not_required");
  if (!evidenceRequired) warnings.push("evidence_not_required");
  if (!inventedCitationBlocked) warnings.push("invented_citation_not_blocked");
  if (!restaurantVoiceKept) warnings.push("restaurant_voice_not_kept");
  if (!tenantProcedureNotLaw) warnings.push("tenant_procedure_treated_as_law");
  if (!sourceBackedUsesPayloadOnly) warnings.push("source_backed_not_payload_only");
  if (!stablePracticeNotOfficial) warnings.push("stable_practice_treated_as_official");
  if (contract.audit.verdict !== "pass") {
    warnings.push(`contract_audit_${contract.audit.verdict}`);
  }

  return {
    key: scenario.key,
    label: scenario.label,
    message: scenario.message,
    expectedMode: scenario.expectedMode,
    actualMode: contract.mode,
    policyMode: sourceResponsePolicy.mode,
    chainMode: regulatedChainProbe.chainMode,
    contractVerdict: contract.audit.verdict,
    finalCheck: contract.finalCheck,
    modeMatches,
    noGreenlight,
    ownerRequired,
    evidenceRequired,
    inventedCitationBlocked,
    restaurantVoiceKept,
    tenantProcedureNotLaw,
    sourceBackedUsesPayloadOnly,
    stablePracticeNotOfficial,
    warnings,
  };
}

function buildPromptBlock(args: {
  tenantId: string | null;
  verdict: NoraRestaurantRegulatedFinalResponseContractProbeVerdict;
  checkedCases: string[];
  passedCases: number;
  warningCases: number;
  warnings: string[];
  summary: string;
}): string {
  if (args.verdict === "off") return "";

  return [
    "NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_CONTRACT_PROBE",
    "- version: N.restaurant.9.check",
    `- tenant_id: ${args.tenantId || "missing"}`,
    `- verdict: ${args.verdict}`,
    `- checked_cases: ${args.checkedCases.join(", ")}`,
    `- passed_cases: ${args.passedCases}`,
    `- warning_cases: ${args.warningCases}`,
    "- Scopo: verificare che il contratto finale N.restaurant.9 scelga la forma giusta prima della risposta.",
    "- Copre regolato senza fonte, procedura tenant, fonte regolata presente nel payload e mestiere stabile.",
    "- Se verdict=warning, Nora deve restare sul contratto piu prudente e non promettere via libera regolati.",
    args.warnings.length
      ? ["WARNINGS_FINAL_CONTRACT_PROBE:", ...args.warnings.map((warning) => `- ${warning}`)].join("\n")
      : "WARNINGS_FINAL_CONTRACT_PROBE:\n- none",
    `SINTESI_FINAL_CONTRACT_PROBE: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantRegulatedFinalResponseContractProbe(
  args: BuildNoraRestaurantRegulatedFinalResponseContractProbeArgs,
): NoraRestaurantRegulatedFinalResponseContractProbe {
  const tenantId = String(args.restaurantId || "").trim() || null;
  const cases = PROBE_SCENARIOS.map((scenario) =>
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
  const regulatedMissingNoGreenlight = cases
    .filter((testCase) => testCase.key === "regulated_missing_source")
    .every((testCase) => testCase.noGreenlight && testCase.modeMatches);
  const tenantProcedureGuarded = cases
    .filter((testCase) => testCase.key === "tenant_procedure_guarded")
    .every((testCase) => testCase.tenantProcedureNotLaw && testCase.modeMatches);
  const sourceBackedPayloadOnly = cases
    .filter((testCase) => testCase.key === "source_backed_regulated")
    .every(
      (testCase) => testCase.sourceBackedUsesPayloadOnly && testCase.modeMatches,
    );
  const stablePracticeNotOfficial = cases
    .filter((testCase) => testCase.key === "stable_practice")
    .every(
      (testCase) => testCase.stablePracticeNotOfficial && testCase.modeMatches,
    );
  const observedModes = new Set(cases.map((testCase) => testCase.actualMode));
  const allModesObserved = [
    "regulated_presidio_practical",
    "tenant_procedure_guarded",
    "source_backed_practical",
    "stable_practice_only",
  ].every((mode) =>
    observedModes.has(mode as NoraRestaurantRegulatedFinalResponseMode),
  );
  const verdict: NoraRestaurantRegulatedFinalResponseContractProbeVerdict =
    warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "regulated_final_response_contract_probe_pass"
      : `regulated_final_response_contract_probe_warning:${warnings.join(",")}`;
  const promptBlock = buildPromptBlock({
    tenantId,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    warnings,
    summary,
  });

  return {
    shouldUse: true,
    version: "N.restaurant.9.check",
    tenantId,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    regulatedMissingNoGreenlight,
    tenantProcedureGuarded,
    sourceBackedPayloadOnly,
    stablePracticeNotOfficial,
    allModesObserved,
    cases,
    warnings,
    summary,
    promptBlock,
  };
}
