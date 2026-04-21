import type { DocsAssistSource } from "./assistant_docs_context";
import { detectNoraRestaurantRegulatedTopics } from "./assistant_restaurant_regulated_topics";
import type { RestaurantStandardsContext } from "./assistant_restaurant_standards_context";

export type NoraControlledRestaurantSourceKind =
  | "stable_practice"
  | "tenant_procedure"
  | "source_backed"
  | "source_required";

export type NoraControlledRestaurantSourceDescriptor = {
  key: string;
  label: string;
  kind: NoraControlledRestaurantSourceKind;
  scope: "tenant" | "global" | "internal";
  citable: boolean;
  regulatedSafe: boolean;
  refreshPolicy: "code_release" | "ai_docs_version" | "tenant_update";
};

export type NoraControlledRestaurantSourceIngestion = {
  shouldUse: boolean;
  mode: "off" | "stable_only" | "tenant_docs" | "source_backed" | "source_required";
  reason: string;
  registryVersion: "N.restaurant.3";
  descriptors: NoraControlledRestaurantSourceDescriptor[];
  citableSourceLabels: string[];
  regulatedCitableSourceLabels: string[];
  regulatedTopicLabels: string[];
  tenantProcedureLabels: string[];
  stablePracticeLabels: string[];
  regulatedCoverage: "not_required" | "missing" | "source_backed";
  promptBlock: string;
};

export type NoraControlledRestaurantSourceAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  stablePracticeNonCitable: boolean;
  regulatedMissingFailClosed: boolean;
  tenantProceduresSeparated: boolean;
  citableSourcesPresent: boolean;
  regulatedCitableSourcesPresent: boolean;
  warnings: string[];
  summary: string;
};

export type NoraControlledRestaurantSourceIngestionWithAudit =
  NoraControlledRestaurantSourceIngestion & {
    audit: NoraControlledRestaurantSourceAudit;
  };

type BuildControlledRestaurantSourceIngestionArgs = {
  userMessage: string;
  docsSources?: DocsAssistSource[] | null;
  restaurantStandardsContext?: RestaurantStandardsContext | null;
  restaurantOperationsKnowledgeUsed?: boolean;
  restaurantSourceGovernanceUsed?: boolean;
  restaurantSourceGovernanceRegulatedRequest?: boolean;
  restaurantSourceGovernanceSourceBacked?: boolean;
};

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function compactLine(value: unknown, maxChars = 150): string {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(0, maxChars - 1)).trim()}...`;
}

function sourceKey(source: DocsAssistSource, index: number): string {
  const id = String(source.id ?? "").trim();
  if (id) return `ai_docs:${id}`;

  const title = normalizeText(source.title || "documento").replace(/\s+/g, "-");
  const section = normalizeText(source.section || "sezione").replace(/\s+/g, "-");
  return `ai_docs:${source.scope}:${title}:${section}:${source.version || 1}:${index}`;
}

function sourceText(source: DocsAssistSource): string {
  return normalizeText(
    [
      source.title,
      source.section,
      ...(Array.isArray(source.tags) ? source.tags : []),
      source.meta?.chapter_title,
      source.meta?.display_title,
      source.meta?.section_key,
      source.meta?.manual_visibility,
      source.meta?.publish_mode,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function isRegulatedSource(source: DocsAssistSource): boolean {
  return detectNoraRestaurantRegulatedTopics(sourceText(source)).detected;
}

function isTenantProcedureCandidate(source: DocsAssistSource): boolean {
  const text = sourceText(source);

  return (
    source.scope === "tenant" &&
    [
      "standard",
      "procedura",
      "procedure",
      "checklist",
      "apertura",
      "chiusura",
      "servizio",
      "sala",
      "cucina",
      "pass",
      "pulizia",
      "ruoli",
    ].some((hint) => text.includes(normalizeText(hint)))
  );
}

function docsSourceLabel(source: DocsAssistSource): string {
  const scope = source.scope === "tenant" ? "tenant" : "global";
  const title = compactLine(source.title || "Documento", 70);
  const section = compactLine(source.section || "Sezione", 70);
  const version = Number(source.version || 1) || 1;
  const updated = source.updatedAt ? ` · aggiornata ${compactLine(source.updatedAt, 10)}` : "";

  return `${scope}: ${title} / ${section} v${version}${updated}`;
}

function buildDocsDescriptors(
  sources: DocsAssistSource[] | null | undefined,
): NoraControlledRestaurantSourceDescriptor[] {
  if (!Array.isArray(sources) || sources.length === 0) return [];

  return sources.slice(0, 6).map((source, index) => {
    const tenantProcedure = isTenantProcedureCandidate(source);
    const regulated = isRegulatedSource(source);
    const label = docsSourceLabel(source);

    return {
      key: sourceKey(source, index),
      label,
      kind: regulated || !tenantProcedure ? "source_backed" : "tenant_procedure",
      scope: source.scope,
      citable: true,
      regulatedSafe: regulated,
      refreshPolicy: source.scope === "tenant" ? "tenant_update" : "ai_docs_version",
    };
  });
}

function stablePracticeDescriptors(
  enabled: boolean,
): NoraControlledRestaurantSourceDescriptor[] {
  if (!enabled) return [];

  return [
    {
      key: "internal:restaurant_operations_core:v1",
      label: "internal: Restaurant Operations Core Canon V1",
      kind: "stable_practice",
      scope: "internal",
      citable: false,
      regulatedSafe: false,
      refreshPolicy: "code_release",
    },
  ];
}

function sourceRequiredDescriptor(
  regulatedRequest: boolean,
  sourceBacked: boolean,
): NoraControlledRestaurantSourceDescriptor[] {
  if (!regulatedRequest || sourceBacked) return [];

  return [
    {
      key: "missing:regulated_source",
      label: "fonte regolata mancante nel payload",
      kind: "source_required",
      scope: "internal",
      citable: false,
      regulatedSafe: false,
      refreshPolicy: "tenant_update",
    },
  ];
}

export function buildNoraControlledRestaurantSourceIngestion(
  args: BuildControlledRestaurantSourceIngestionArgs,
): NoraControlledRestaurantSourceIngestionWithAudit {
  const regulatedTopicDetection = detectNoraRestaurantRegulatedTopics(
    args.userMessage,
  );
  const docsDescriptors = buildDocsDescriptors(args.docsSources);
  const hasRegulatedCitableSource = docsDescriptors.some(
    (source) => source.citable && source.regulatedSafe,
  );
  const stableDescriptors = stablePracticeDescriptors(
    !!args.restaurantOperationsKnowledgeUsed,
  );
  const missingDescriptors = sourceRequiredDescriptor(
    !!args.restaurantSourceGovernanceRegulatedRequest,
    hasRegulatedCitableSource,
  );

  const standardsLabels =
    args.restaurantStandardsContext?.hasStandards === true
      ? (args.restaurantStandardsContext.sourceLabels || []).slice(0, 4)
      : [];

  const standardsDescriptors: NoraControlledRestaurantSourceDescriptor[] =
    standardsLabels.map((label, index) => ({
      key: `restaurant_standards:${index}:${normalizeText(label).replace(/\s+/g, "-")}`,
      label: compactLine(label, 150),
      kind: "tenant_procedure",
      scope: "tenant",
      citable: false,
      regulatedSafe: detectNoraRestaurantRegulatedTopics(label).detected,
      refreshPolicy: "tenant_update",
    }));

  const descriptors = [
    ...docsDescriptors,
    ...standardsDescriptors,
    ...stableDescriptors,
    ...missingDescriptors,
  ];

  const shouldUse =
    descriptors.length > 0 ||
    !!args.restaurantSourceGovernanceUsed ||
    !!args.restaurantOperationsKnowledgeUsed;

  if (!shouldUse) {
    const offResult: NoraControlledRestaurantSourceIngestion = {
      shouldUse: false,
      mode: "off",
      reason: "no_controlled_restaurant_sources_needed",
      registryVersion: "N.restaurant.3",
      descriptors: [],
      citableSourceLabels: [],
      regulatedCitableSourceLabels: [],
      regulatedTopicLabels: [],
      tenantProcedureLabels: [],
      stablePracticeLabels: [],
      regulatedCoverage: "not_required",
      promptBlock: "",
    };

    return withControlledRestaurantSourceAudit(offResult);
  }

  const citableSourceLabels = descriptors
    .filter((source) => source.citable)
    .map((source) => source.label)
    .slice(0, 6);
  const regulatedCitableSourceLabels = descriptors
    .filter((source) => source.citable && source.regulatedSafe)
    .map((source) => source.label)
    .slice(0, 6);
  const regulatedTopicLabels = regulatedTopicDetection.labels.slice(0, 6);
  const tenantProcedureLabels = descriptors
    .filter((source) => source.kind === "tenant_procedure")
    .map((source) => source.label)
    .slice(0, 6);
  const stablePracticeLabels = descriptors
    .filter((source) => source.kind === "stable_practice")
    .map((source) => source.label)
    .slice(0, 3);

  const regulatedCoverage =
    args.restaurantSourceGovernanceRegulatedRequest &&
    regulatedCitableSourceLabels.length > 0
      ? "source_backed"
      : args.restaurantSourceGovernanceRegulatedRequest
        ? "missing"
        : "not_required";

  const mode =
    args.restaurantSourceGovernanceRegulatedRequest &&
    regulatedCitableSourceLabels.length === 0
      ? "source_required"
      : citableSourceLabels.length > 0
        ? "source_backed"
        : tenantProcedureLabels.length > 0
          ? "tenant_docs"
          : stablePracticeLabels.length > 0
            ? "stable_only"
            : "off";

  const reason =
    mode === "source_required"
      ? "regulated_topic_without_payload_source"
      : mode === "source_backed"
        ? "ai_docs_sources_available"
        : mode === "tenant_docs"
          ? "tenant_standards_or_procedures_available"
          : mode === "stable_only"
            ? "stable_practice_registry_only"
            : "no_controlled_source_available";

  const promptBlock = [
    "NORA_RESTAURANT_CONTROLLED_SOURCE_INGESTION",
    "- registry_version: N.restaurant.3",
    `- mode: ${mode}`,
    `- reason: ${reason}`,
    `- regulated_coverage: ${regulatedCoverage}`,
    `- regulated_topics: ${
      regulatedTopicLabels.length ? regulatedTopicLabels.join(", ") : "none"
    }`,
    "- Scopo: iniziare una ingestion controllata delle fonti ristorative senza scraping, import massivo o citazioni inventate.",
    "- Canali ammessi adesso: ai_docs recuperati nel payload, standard/procedure tenant derivati dai docs, core interno di mestiere stabile.",
    "- Il core interno di mestiere stabile aiuta il ragionamento ma non e una fonte citabile e non copre normativa, HACCP ufficiale, CCNL, privacy o obblighi.",
    "- Una procedura tenant vale solo se arriva da standard, memoria o documento del locale; se e solo dedotta, chiedi verifica.",
    "- Una fonte ai_docs e citabile solo se elencata qui o nel governo fonti; non inventare titolo, versione, ente o data.",
    "- Se il tema e regolato e regulated_coverage=missing, resta in presidio prudente: blocca il rischio, verifica responsabile/fonte ufficiale, non dare via libera normativi.",
    citableSourceLabels.length
      ? ["FONTI_AI_DOCS_CITABILI:", ...citableSourceLabels.map((label) => `- ${label}`)].join("\n")
      : "FONTI_AI_DOCS_CITABILI:\n- Nessuna fonte ai_docs citabile disponibile nel payload.",
    regulatedCitableSourceLabels.length
      ? ["FONTI_REGOLATE_CITABILI:", ...regulatedCitableSourceLabels.map((label) => `- ${label}`)].join("\n")
      : "FONTI_REGOLATE_CITABILI:\n- Nessuna fonte regolata citabile disponibile nel payload.",
    tenantProcedureLabels.length
      ? ["PROCEDURE_STANDARD_TENANT_CANDIDATE:", ...tenantProcedureLabels.map((label) => `- ${label}`)].join("\n")
      : "PROCEDURE_STANDARD_TENANT_CANDIDATE:\n- Nessuna procedura tenant forte disponibile nel payload.",
    stablePracticeLabels.length
      ? ["MESTIERE_STABILE_NON_CITABILE:", ...stablePracticeLabels.map((label) => `- ${label}`)].join("\n")
      : "MESTIERE_STABILE_NON_CITABILE:\n- Nessun core stabile attivo per questa risposta.",
  ].join("\n");

  return withControlledRestaurantSourceAudit({
    shouldUse: true,
    mode,
    reason,
    registryVersion: "N.restaurant.3",
    descriptors,
    citableSourceLabels,
    regulatedCitableSourceLabels,
    regulatedTopicLabels,
    tenantProcedureLabels,
    stablePracticeLabels,
    regulatedCoverage,
    promptBlock,
  });
}

function buildControlledRestaurantSourceAudit(
  ingestion: NoraControlledRestaurantSourceIngestion,
): NoraControlledRestaurantSourceAudit {
  const stableDescriptors = ingestion.descriptors.filter(
    (source) => source.kind === "stable_practice",
  );
  const tenantProcedureDescriptors = ingestion.descriptors.filter(
    (source) => source.kind === "tenant_procedure",
  );
  const sourceRequiredDescriptors = ingestion.descriptors.filter(
    (source) => source.kind === "source_required",
  );
  const citableDescriptors = ingestion.descriptors.filter(
    (source) => source.citable,
  );

  const stablePracticeNonCitable =
    stableDescriptors.length === 0 ||
    stableDescriptors.every((source) => source.citable === false);
  const regulatedMissingFailClosed =
    ingestion.regulatedCoverage !== "missing" ||
    (ingestion.mode === "source_required" &&
      sourceRequiredDescriptors.length > 0 &&
      ingestion.promptBlock.includes("regulated_coverage: missing") &&
      ingestion.promptBlock.includes("non dare via libera"));
  const tenantProceduresSeparated =
    tenantProcedureDescriptors.length === 0 ||
    tenantProcedureDescriptors.every(
      (source) =>
        source.scope === "tenant" &&
        source.kind === "tenant_procedure" &&
        source.refreshPolicy === "tenant_update",
    );
  const citableSourcesPresent =
    citableDescriptors.length > 0 && ingestion.citableSourceLabels.length > 0;
  const regulatedCitableSourcesPresent =
    ingestion.regulatedCitableSourceLabels.length > 0;

  const warnings: string[] = [];
  if (!stablePracticeNonCitable) {
    warnings.push("stable_practice_marked_citable");
  }
  if (!regulatedMissingFailClosed) {
    warnings.push("regulated_missing_not_fail_closed");
  }
  if (!tenantProceduresSeparated) {
    warnings.push("tenant_procedure_not_separated");
  }
  if (
    ingestion.mode === "source_backed" &&
    ingestion.citableSourceLabels.length === 0
  ) {
    warnings.push("source_backed_without_citable_label");
  }
  if (
    ingestion.regulatedCoverage === "source_backed" &&
    !regulatedCitableSourcesPresent
  ) {
    warnings.push("regulated_source_backed_without_regulated_citable_label");
  }

  const checkedCases = [
    "regulated_missing_fail_closed",
    "regulated_source_backed_requires_regulated_citable_source",
    "tenant_procedure_separation",
    "stable_practice_not_citable",
  ];
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "controlled_source_registry_guardrails_pass"
      : `controlled_source_registry_guardrails_warning:${warnings.join(",")}`;

  return {
    verdict,
    checkedCases,
    stablePracticeNonCitable,
    regulatedMissingFailClosed,
    tenantProceduresSeparated,
    citableSourcesPresent,
    regulatedCitableSourcesPresent,
    warnings,
    summary,
  };
}

function withControlledRestaurantSourceAudit(
  ingestion: NoraControlledRestaurantSourceIngestion,
): NoraControlledRestaurantSourceIngestionWithAudit {
  return {
    ...ingestion,
    audit: buildControlledRestaurantSourceAudit(ingestion),
  };
}
