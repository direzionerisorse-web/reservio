import type {
  NoraControlledRestaurantSourceIngestionWithAudit,
} from "./assistant_restaurant_controlled_sources";
import type {
  NoraRestaurantRegulatedAdvisorRouting,
} from "./assistant_restaurant_regulated_advisors";
import type {
  NoraRestaurantRegulatedResponsePlaybook,
} from "./assistant_restaurant_regulated_response_playbook";
import { detectNoraRestaurantRegulatedTopics } from "./assistant_restaurant_regulated_topics";
import type {
  NoraRestaurantSourceResponsePolicy,
} from "./assistant_restaurant_source_response_policy";
import type {
  NoraRestaurantSourceGovernance,
} from "./assistant_restaurant_source_governance";

export type NoraRestaurantRegulatedChainProbeVerdict =
  | "off"
  | "pass"
  | "warning";

export type NoraRestaurantRegulatedChainMode =
  | "not_regulated"
  | "regulated_missing_source"
  | "regulated_source_backed"
  | "tenant_procedure"
  | "stable_practice"
  | "unknown";

export type NoraRestaurantRegulatedChainProbe = {
  shouldUse: boolean;
  version: "N.restaurant.8";
  verdict: NoraRestaurantRegulatedChainProbeVerdict;
  chainMode: NoraRestaurantRegulatedChainMode;
  reason: string;
  regulatedTopicLabels: string[];
  detectorMatchesGovernance: boolean;
  registryMatchesGovernance: boolean;
  policyMatchesRegistry: boolean;
  advisorFollowsPolicy: boolean;
  playbookFollowsPolicy: boolean;
  auditsPassing: boolean;
  checkedStages: string[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type BuildNoraRestaurantRegulatedChainProbeArgs = {
  userMessage: string;
  sourceGovernance: NoraRestaurantSourceGovernance;
  controlledSourceIngestion: NoraControlledRestaurantSourceIngestionWithAudit;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  regulatedAdvisorRouting: NoraRestaurantRegulatedAdvisorRouting;
  regulatedResponsePlaybook: NoraRestaurantRegulatedResponsePlaybook;
};

function uniqueCompact(values: string[], maxItems = 8): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function yesNo(value: boolean): string {
  return value ? "ok" : "warning";
}

function resolveChainMode(args: {
  sourceGovernance: NoraRestaurantSourceGovernance;
  controlledSourceIngestion: NoraControlledRestaurantSourceIngestionWithAudit;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
}): NoraRestaurantRegulatedChainMode {
  if (
    args.sourceGovernance.regulatedRequest &&
    args.controlledSourceIngestion.regulatedCoverage === "missing"
  ) {
    return "regulated_missing_source";
  }

  if (
    args.sourceGovernance.regulatedRequest &&
    args.controlledSourceIngestion.regulatedCoverage === "source_backed"
  ) {
    return "regulated_source_backed";
  }

  if (args.sourceResponsePolicy.mode === "tenant_procedure_grounding") {
    return "tenant_procedure";
  }

  if (args.sourceResponsePolicy.mode === "stable_practice_only") {
    return "stable_practice";
  }

  if (
    !args.sourceGovernance.regulatedRequest &&
    args.sourceResponsePolicy.mode === "off"
  ) {
    return "not_regulated";
  }

  return "unknown";
}

function buildWarnings(args: {
  detectorMatchesGovernance: boolean;
  registryMatchesGovernance: boolean;
  policyMatchesRegistry: boolean;
  advisorFollowsPolicy: boolean;
  playbookFollowsPolicy: boolean;
  auditsPassing: boolean;
}): string[] {
  const warnings: string[] = [];

  if (!args.detectorMatchesGovernance) {
    warnings.push("regulated_detector_governance_mismatch");
  }
  if (!args.registryMatchesGovernance) {
    warnings.push("controlled_registry_governance_mismatch");
  }
  if (!args.policyMatchesRegistry) {
    warnings.push("source_policy_registry_mismatch");
  }
  if (!args.advisorFollowsPolicy) {
    warnings.push("regulated_advisor_policy_mismatch");
  }
  if (!args.playbookFollowsPolicy) {
    warnings.push("regulated_playbook_policy_mismatch");
  }
  if (!args.auditsPassing) {
    warnings.push("regulated_chain_audit_warning");
  }

  return warnings;
}

function buildPromptBlock(args: {
  chainMode: NoraRestaurantRegulatedChainMode;
  verdict: NoraRestaurantRegulatedChainProbeVerdict;
  regulatedTopicLabels: string[];
  detectorMatchesGovernance: boolean;
  registryMatchesGovernance: boolean;
  policyMatchesRegistry: boolean;
  advisorFollowsPolicy: boolean;
  playbookFollowsPolicy: boolean;
  auditsPassing: boolean;
  warnings: string[];
  summary: string;
}): string {
  if (args.verdict === "off") return "";

  return [
    "NORA_RESTAURANT_REGULATED_CHAIN_PROBE",
    "- version: N.restaurant.8",
    `- verdict: ${args.verdict}`,
    `- chain_mode: ${args.chainMode}`,
    `- regulated_topics: ${
      args.regulatedTopicLabels.length
        ? args.regulatedTopicLabels.join(", ")
        : "none"
    }`,
    "- Scopo: verificare end-to-end detector, governance fonti, registry controllato, policy risposta, advisor e playbook.",
    "- Se verdict=warning, Nora resta su presidio operativo prudente e non da via libera regolato.",
    "- La catena deve restare deterministic-first: nessuna fonte inventata, nessuna procedura tenant inventata, nessuna normativa senza payload.",
    "STADI_CATENA:",
    `- detector_governance: ${yesNo(args.detectorMatchesGovernance)}`,
    `- registry_governance: ${yesNo(args.registryMatchesGovernance)}`,
    `- policy_registry: ${yesNo(args.policyMatchesRegistry)}`,
    `- advisor_policy: ${yesNo(args.advisorFollowsPolicy)}`,
    `- playbook_policy: ${yesNo(args.playbookFollowsPolicy)}`,
    `- audits: ${yesNo(args.auditsPassing)}`,
    args.warnings.length
      ? ["WARNINGS_CATENA:", ...args.warnings.map((warning) => `- ${warning}`)].join("\n")
      : "WARNINGS_CATENA:\n- none",
    `SINTESI_CATENA: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantRegulatedChainProbe(
  args: BuildNoraRestaurantRegulatedChainProbeArgs,
): NoraRestaurantRegulatedChainProbe {
  const detection = detectNoraRestaurantRegulatedTopics(args.userMessage);
  const governance = args.sourceGovernance;
  const ingestion = args.controlledSourceIngestion;
  const policy = args.sourceResponsePolicy;
  const advisor = args.regulatedAdvisorRouting;
  const playbook = args.regulatedResponsePlaybook;
  const hasRegulatedRuntime =
    detection.detected ||
    governance.regulatedRequest ||
    ingestion.regulatedCoverage !== "not_required" ||
    policy.mode === "regulated_fail_closed" ||
    advisor.shouldUse ||
    playbook.shouldUse;

  if (!hasRegulatedRuntime) {
    return {
      shouldUse: false,
      version: "N.restaurant.8",
      verdict: "off",
      chainMode: "not_regulated",
      reason: "no_regulated_chain_probe_needed",
      regulatedTopicLabels: [],
      detectorMatchesGovernance: true,
      registryMatchesGovernance: true,
      policyMatchesRegistry: true,
      advisorFollowsPolicy: true,
      playbookFollowsPolicy: true,
      auditsPassing: true,
      checkedStages: [],
      warnings: [],
      summary: "regulated_chain_probe_off",
      promptBlock: "",
    };
  }

  const regulatedTopicLabels = uniqueCompact([
    ...detection.labels,
    ...governance.regulatedTopicLabels,
    ...ingestion.regulatedTopicLabels,
    ...advisor.regulatedTopicLabels,
  ]);
  const chainMode = resolveChainMode({
    sourceGovernance: governance,
    controlledSourceIngestion: ingestion,
    sourceResponsePolicy: policy,
  });
  const detectorMatchesGovernance =
    detection.detected === governance.regulatedRequest ||
    (!detection.detected && governance.regulatedTopicLabels.length > 0);
  const registryMatchesGovernance =
    !governance.regulatedRequest ||
    (ingestion.regulatedCoverage !== "not_required" &&
      ingestion.regulatedTopicLabels.length > 0);
  const policyMatchesRegistry =
    (ingestion.regulatedCoverage === "missing" &&
      policy.mode === "regulated_fail_closed" &&
      policy.mustUseOperationalPresidio &&
      policy.mustAskForVerification) ||
    (ingestion.regulatedCoverage === "source_backed" &&
      policy.mode === "source_backed_answer" &&
      policy.mayCiteSources) ||
    (ingestion.regulatedCoverage === "not_required" &&
      policy.mode !== "regulated_fail_closed");
  const advisorFollowsPolicy =
    !policy.mustAskForVerification ||
    (advisor.shouldUse &&
      advisor.doNotDecideAlone &&
      advisor.advisorLabels.length > 0 &&
      advisor.evidenceToPrepare.length > 0);
  const playbookFollowsPolicy =
    !policy.shouldUse ||
    (playbook.shouldUse &&
      ((policy.mode === "regulated_fail_closed" &&
        playbook.mode === "regulated_presidio") ||
        (policy.mode === "source_backed_answer" &&
          playbook.mode === "source_backed_practical") ||
        (policy.mode === "tenant_procedure_grounding" &&
          playbook.mode === "tenant_procedure_check") ||
        policy.mode === "stable_practice_only"));
  const auditsPassing =
    ingestion.audit.verdict === "pass" &&
    policy.audit.verdict === "pass" &&
    advisor.audit.verdict === "pass" &&
    playbook.audit.verdict === "pass";
  const checkedStages = [
    "detector_governance",
    "controlled_registry_governance",
    "source_policy_registry",
    "regulated_advisor_policy",
    "regulated_playbook_policy",
    "component_audits",
  ];
  const warnings = buildWarnings({
    detectorMatchesGovernance,
    registryMatchesGovernance,
    policyMatchesRegistry,
    advisorFollowsPolicy,
    playbookFollowsPolicy,
    auditsPassing,
  });
  const verdict: NoraRestaurantRegulatedChainProbeVerdict = warnings.length
    ? "warning"
    : "pass";
  const reason =
    verdict === "pass"
      ? "regulated_chain_contract_pass"
      : "regulated_chain_contract_warning";
  const summary =
    verdict === "pass"
      ? `regulated_chain_probe_pass:${chainMode}`
      : `regulated_chain_probe_warning:${warnings.join(",")}`;
  const promptBlock = buildPromptBlock({
    chainMode,
    verdict,
    regulatedTopicLabels,
    detectorMatchesGovernance,
    registryMatchesGovernance,
    policyMatchesRegistry,
    advisorFollowsPolicy,
    playbookFollowsPolicy,
    auditsPassing,
    warnings,
    summary,
  });

  return {
    shouldUse: true,
    version: "N.restaurant.8",
    verdict,
    chainMode,
    reason,
    regulatedTopicLabels,
    detectorMatchesGovernance,
    registryMatchesGovernance,
    policyMatchesRegistry,
    advisorFollowsPolicy,
    playbookFollowsPolicy,
    auditsPassing,
    checkedStages,
    warnings,
    summary,
    promptBlock,
  };
}
