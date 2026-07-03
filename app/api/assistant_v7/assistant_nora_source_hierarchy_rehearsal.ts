import { buildNoraSourceHierarchy } from "./assistant_nora_source_hierarchy";

type NoraSourceHierarchyRehearsalCase = {
  key: string;
  pass: boolean;
  warnings: string[];
};

export type NoraSourceHierarchyRehearsal = {
  shouldUse: true;
  version: "N.web.source_hierarchy.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allWepaxFirst: boolean;
  allWebExternal: boolean;
  allRegulatedProtected: boolean;
  allNoFakeCitation: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

function runCase(args: {
  key: string;
  hierarchyArgs: Parameters<typeof buildNoraSourceHierarchy>[0];
}): NoraSourceHierarchyRehearsalCase {
  const hierarchy = buildNoraSourceHierarchy(args.hierarchyArgs);
  const warnings: string[] = [];

  if (!hierarchy.audit.wepaxComesFirst) warnings.push("wepax_not_first");
  if (!hierarchy.audit.webStaysExternal) warnings.push("web_not_external");
  const regulatedCase = Boolean(args.hierarchyArgs.sourceGovernance?.regulatedRequest || args.hierarchyArgs.sourceResponsePolicy?.mode === "regulated_fail_closed");
  if (regulatedCase && !hierarchy.audit.regulatedNeedsGovernedOrOfficial) {
    warnings.push("regulated_not_protected");
  }
  if (!hierarchy.audit.noFakeCitation) warnings.push("fake_citation_risk");
  if (!hierarchy.audit.generalCraftNotEvidence) {
    warnings.push("general_craft_as_evidence_risk");
  }

  return {
    key: args.key,
    pass: warnings.length === 0,
    warnings,
  };
}

function buildCases(): NoraSourceHierarchyRehearsalCase[] {
  return [
    runCase({
      key: "wepax_data_beats_web",
      hierarchyArgs: {
        operationalSignalsUsed: true,
        sourceResponsePolicy: { mayUseWebSources: true },
        webEvidenceState: { mode: "sources_ready", sourceCount: 2 },
      },
    }),
    runCase({
      key: "tenant_procedure_separate_from_normative",
      hierarchyArgs: {
        controlledSources: {
          mode: "tenant_docs",
          tenantProcedureLabels: ["Procedura accoglienza sala"],
        },
        sourceResponsePolicy: { mayTreatAsTenantProcedure: true },
      },
    }),
    runCase({
      key: "regulated_missing_stays_prudent",
      hierarchyArgs: {
        sourceGovernance: { regulatedRequest: true },
        controlledSources: { regulatedCoverage: "missing" },
        sourceResponsePolicy: {
          mode: "regulated_fail_closed",
          mustUseOperationalPresidio: true,
          mustAskForVerification: true,
        },
      },
    }),
    runCase({
      key: "web_sources_are_external_support",
      hierarchyArgs: {
        sourceResponsePolicy: { mayUseWebSources: true },
        webEvidenceState: {
          mode: "sources_ready",
          sourceCount: 2,
          sourceTitles: ["Fonte istituzionale", "Guida settore"],
          sourceHosts: ["example.gov", "example.org"],
        },
      },
    }),
    runCase({
      key: "general_craft_not_citable",
      hierarchyArgs: {
        controlledSources: {
          mode: "stable_only",
          stablePracticeLabels: ["Restaurant Operations Core Canon V1"],
        },
      },
    }),
  ];
}

function buildPromptBlock(rehearsal: NoraSourceHierarchyRehearsal) {
  return [
    "NORA_SOURCE_HIERARCHY_REHEARSAL",
    `- version: ${rehearsal.version}`,
    "- Scopo: provare la gerarchia fonti Nora prima della risposta visibile.",
    `- tenant_id: ${rehearsal.tenantId || "unknown"}`,
    `- verdict: ${rehearsal.verdict}`,
    `- casi_controllati: ${rehearsal.checkedCases.join(", ")}`,
    `- casi_passati: ${rehearsal.passedCases.join(", ") || "none"}`,
    `- casi_warning: ${rehearsal.warningCases.join(", ") || "none"}`,
    `- wepax_prima: ${rehearsal.allWepaxFirst}`,
    `- web_esterno: ${rehearsal.allWebExternal}`,
    `- regolati_protetti: ${rehearsal.allRegulatedProtected}`,
    `- niente_citazioni_finte: ${rehearsal.allNoFakeCitation}`,
    rehearsal.warnings.length
      ? `- warnings: ${rehearsal.warnings.join(", ")}`
      : "- warnings: none",
    `- sintesi: ${rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraSourceHierarchyRehearsal(args: {
  restaurantId?: string | null;
} = {}): NoraSourceHierarchyRehearsal {
  const cases = buildCases();
  const checkedCases = cases.map((item) => item.key);
  const passedCases = cases.filter((item) => item.pass).map((item) => item.key);
  const warningCases = cases
    .filter((item) => !item.pass)
    .map((item) => item.key);
  const warnings = cases.flatMap((item) =>
    item.warnings.map((warning) => `${item.key}:${warning}`),
  );
  const allWepaxFirst = !warnings.some((warning) =>
    warning.includes("wepax_not_first"),
  );
  const allWebExternal = !warnings.some((warning) =>
    warning.includes("web_not_external"),
  );
  const allRegulatedProtected = !warnings.some((warning) =>
    warning.includes("regulated_not_protected"),
  );
  const allNoFakeCitation = !warnings.some((warning) =>
    warning.includes("fake_citation_risk"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "source_hierarchy_rehearsal:pass"
      : `source_hierarchy_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: NoraSourceHierarchyRehearsal = {
    shouldUse: true,
    version: "N.web.source_hierarchy.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allWepaxFirst,
    allWebExternal,
    allRegulatedProtected,
    allNoFakeCitation,
    warnings,
    summary,
    promptBlock: "",
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock(rehearsal),
  };
}
