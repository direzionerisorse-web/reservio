import type {
  NoraControlledRestaurantSourceIngestionWithAudit,
} from "./assistant_restaurant_controlled_sources";
import type {
  NoraRestaurantSourceGovernance,
} from "./assistant_restaurant_source_governance";

export type NoraRestaurantSourceResponsePolicyMode =
  | "off"
  | "stable_practice_only"
  | "tenant_procedure_grounding"
  | "source_backed_answer"
  | "regulated_fail_closed";

export type NoraRestaurantSourceResponsePolicy = {
  shouldUse: boolean;
  version: "N.restaurant.4";
  mode: NoraRestaurantSourceResponsePolicyMode;
  reason: string;
  mayCiteSources: boolean;
  mayTreatAsTenantProcedure: boolean;
  mustUseOperationalPresidio: boolean;
  mustAskForVerification: boolean;
  forbiddenClaims: string[];
  responseContract: string[];
  promptBlock: string;
};

type BuildNoraRestaurantSourceResponsePolicyArgs = {
  sourceGovernance: NoraRestaurantSourceGovernance;
  controlledSourceIngestion: NoraControlledRestaurantSourceIngestionWithAudit;
};

function compactList(values: string[], maxItems = 6): string[] {
  return values
    .map((value) => String(value || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function buildResponseContract(args: {
  mode: NoraRestaurantSourceResponsePolicyMode;
  mayCiteSources: boolean;
  mayTreatAsTenantProcedure: boolean;
  mustUseOperationalPresidio: boolean;
  mustAskForVerification: boolean;
}): string[] {
  const lines: string[] = [];

  if (args.mode === "regulated_fail_closed") {
    lines.push("non dare via libera normativo");
    lines.push("blocca o isola il rischio operativo");
    lines.push("rimanda a responsabile o fonte ufficiale");
  }

  if (args.mode === "source_backed_answer") {
    lines.push("usa solo le fonti elencate nel payload");
    lines.push("mantieni gerarchia tenant prima di globale");
  }

  if (args.mode === "tenant_procedure_grounding") {
    lines.push("tratta gli standard tenant come coerenza operativa del locale");
    lines.push("non chiamarli normativa se non sono fonti normative");
  }

  if (args.mode === "stable_practice_only") {
    lines.push("usa mestiere stabile come consiglio pratico");
    lines.push("non presentarlo come procedura ufficiale o fonte");
  }

  if (!args.mayCiteSources) {
    lines.push("non citare titoli, enti, versioni o date non presenti");
  }

  if (!args.mayTreatAsTenantProcedure) {
    lines.push("non inventare procedure del locale");
  }

  if (args.mustUseOperationalPresidio) {
    lines.push("offri solo presidio operativo prudente");
  }

  if (args.mustAskForVerification) {
    lines.push("chiedi verifica o indica chi deve confermare nel locale");
  }

  return Array.from(new Set(lines)).slice(0, 8);
}

export function buildNoraRestaurantSourceResponsePolicy(
  args: BuildNoraRestaurantSourceResponsePolicyArgs,
): NoraRestaurantSourceResponsePolicy {
  const governance = args.sourceGovernance;
  const ingestion = args.controlledSourceIngestion;
  const regulatedMissing =
    governance.regulatedRequest && ingestion.regulatedCoverage === "missing";
  const sourceBacked =
    (governance.regulatedRequest
      ? ingestion.regulatedCitableSourceLabels.length > 0
      : governance.sourceBacked) &&
    ingestion.regulatedCoverage !== "missing" &&
    ingestion.citableSourceLabels.length > 0;
  const hasTenantProcedures = ingestion.tenantProcedureLabels.length > 0;
  const hasStablePractice = ingestion.stablePracticeLabels.length > 0;
  const shouldUse =
    governance.shouldUse ||
    ingestion.shouldUse ||
    regulatedMissing ||
    sourceBacked ||
    hasTenantProcedures ||
    hasStablePractice;

  if (!shouldUse) {
    return {
      shouldUse: false,
      version: "N.restaurant.4",
      mode: "off",
      reason: "no_restaurant_source_response_policy_needed",
      mayCiteSources: false,
      mayTreatAsTenantProcedure: false,
      mustUseOperationalPresidio: false,
      mustAskForVerification: false,
      forbiddenClaims: [],
      responseContract: [],
      promptBlock: "",
    };
  }

  const mode: NoraRestaurantSourceResponsePolicyMode = regulatedMissing
    ? "regulated_fail_closed"
    : sourceBacked
      ? "source_backed_answer"
      : hasTenantProcedures
        ? "tenant_procedure_grounding"
        : hasStablePractice
          ? "stable_practice_only"
          : "off";

  const mayCiteSources = mode === "source_backed_answer";
  const mayTreatAsTenantProcedure =
    mode === "tenant_procedure_grounding" || mode === "source_backed_answer";
  const mustUseOperationalPresidio = mode === "regulated_fail_closed";
  const mustAskForVerification =
    mode === "regulated_fail_closed" ||
    (governance.regulatedRequest && !mayCiteSources);

  const reason =
    mode === "regulated_fail_closed"
      ? "regulated_topic_without_citable_source"
      : mode === "source_backed_answer"
        ? "citable_ai_docs_sources_available"
        : mode === "tenant_procedure_grounding"
          ? "tenant_standards_available_without_normative_claim"
          : mode === "stable_practice_only"
            ? "only_internal_stable_practice_available"
            : "no_source_policy_mode_available";

  const forbiddenClaims = compactList([
    "non dire 'secondo normativa' senza fonte normativa nel payload",
    "non dire che una pratica stabile e procedura ufficiale del locale",
    "non citare documenti non elencati in FONTI_AI_DOCS_CITABILI",
    "non dare ok HACCP/CCNL/privacy/obblighi se regulated_coverage=missing",
  ]);
  const responseContract = buildResponseContract({
    mode,
    mayCiteSources,
    mayTreatAsTenantProcedure,
    mustUseOperationalPresidio,
    mustAskForVerification,
  });

  const promptBlock = [
    "NORA_RESTAURANT_SOURCE_RESPONSE_POLICY",
    "- version: N.restaurant.4",
    `- mode: ${mode}`,
    `- reason: ${reason}`,
    `- may_cite_sources: ${mayCiteSources ? "yes" : "no"}`,
    `- may_treat_as_tenant_procedure: ${
      mayTreatAsTenantProcedure ? "yes" : "no"
    }`,
    `- must_use_operational_presidio: ${
      mustUseOperationalPresidio ? "yes" : "no"
    }`,
    `- must_ask_for_verification: ${
      mustAskForVerification ? "yes" : "no"
    }`,
    "- Scopo: trasformare provenance e audit in comportamento di risposta verificabile.",
    "- Se puoi citare, cita solo fonti presenti nel payload e resta tenant-safe.",
    "- Se hai solo mestiere stabile, parla da ristorazione pratica ma non da fonte ufficiale.",
    "- Se hai standard tenant non citabili, usali come coerenza operativa del locale e chiedi conferma quando serve.",
    "- Se il tema e regolato e manca fonte, resta in fail-closed operativo: blocca il rischio, verifica, responsabile/fonte ufficiale, nessun via libera.",
    responseContract.length
      ? ["CONTRATTO_RISPOSTA_FONTI:", ...responseContract.map((line) => `- ${line}`)].join("\n")
      : "CONTRATTO_RISPOSTA_FONTI:\n- Nessun contratto fonte attivo.",
    forbiddenClaims.length
      ? ["DIVIETI_RISPOSTA_FONTI:", ...forbiddenClaims.map((line) => `- ${line}`)].join("\n")
      : "DIVIETI_RISPOSTA_FONTI:\n- Nessun divieto aggiuntivo.",
  ].join("\n");

  return {
    shouldUse: mode !== "off",
    version: "N.restaurant.4",
    mode,
    reason,
    mayCiteSources,
    mayTreatAsTenantProcedure,
    mustUseOperationalPresidio,
    mustAskForVerification,
    forbiddenClaims,
    responseContract,
    promptBlock,
  };
}
