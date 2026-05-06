import { buildNoraSourceDisclosure } from "./assistant_nora_source_disclosure";

type NoraSourceDisclosureRehearsalCase = {
  key: string;
  pass: boolean;
  warnings: string[];
};

export type NoraSourceDisclosureRehearsal = {
  shouldUse: true;
  version: "N.web.source_disclosure.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allUsefulOnly: boolean;
  allMaxFourOrigins: boolean;
  allSeparateWeb: boolean;
  allBlockFakeSources: boolean;
  allRegulatedVerified: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

function runCase(args: {
  key: string;
  disclosureArgs: Parameters<typeof buildNoraSourceDisclosure>[0];
}): NoraSourceDisclosureRehearsalCase {
  const disclosure = buildNoraSourceDisclosure(args.disclosureArgs);
  const warnings: string[] = [];

  if (!disclosure.audit.onlyShowsWhenUseful) warnings.push("not_useful_only");
  if (!disclosure.audit.maxFourOriginLines) warnings.push("too_many_origins");
  if (!disclosure.audit.separatesExternalWeb) warnings.push("web_not_separated");
  if (!disclosure.audit.blocksFakeSources) warnings.push("fake_source_risk");
  if (!disclosure.audit.regulatedKeepsVerification) {
    warnings.push("regulated_without_verification");
  }
  if (!disclosure.audit.visibleLanguageSafe) warnings.push("visible_language_risk");

  return {
    key: args.key,
    pass: warnings.length === 0,
    warnings,
  };
}

function buildCases(): NoraSourceDisclosureRehearsalCase[] {
  return [
    runCase({
      key: "simple_restaurant_craft_stays_light",
      disclosureArgs: {
        sourceHierarchy: {
          mode: "wepax_first",
          originLabels: ["Mestiere generale: utile per ragionare, non una fonte ufficiale."],
        },
      },
    }),
    runCase({
      key: "wepax_origin_short",
      disclosureArgs: {
        operationalSignalsUsed: true,
        directorContextUsed: true,
        sourceHierarchy: {
          mode: "wepax_first",
          originLabels: ["Sistema WePAX: dati del locale gia presenti."],
        },
      },
    }),
    runCase({
      key: "external_web_has_declared_sources",
      disclosureArgs: {
        sourceResponsePolicy: { mayUseWebSources: true, mayCiteSources: true },
        webEvidenceState: {
          mode: "sources_ready",
          sourceCount: 3,
          sourceTitles: ["Ministero della Salute", "FIPE"],
          sourceHosts: ["salute.gov.it", "fipe.it"],
        },
        sourceHierarchy: {
          mode: "web_external_support",
          originLabels: ["Fonte esterna: riferimento pubblico da tenere separato dal locale."],
        },
      },
    }),
    runCase({
      key: "web_needed_without_sources_uses_verification",
      disclosureArgs: {
        sourceResponsePolicy: {
          mayUseWebSources: true,
          mustAskForVerification: true,
        },
        webEvidenceState: {
          mode: "needed_unavailable",
          sourceCount: 0,
          riskLevel: "medium",
        },
        sourceHierarchy: {
          mode: "missing_source_path",
          verificationMoves: ["controllare fonte ufficiale prima di chiudere"],
        },
      },
    }),
    runCase({
      key: "regulated_topic_keeps_prudence",
      disclosureArgs: {
        sourceResponsePolicy: {
          mode: "regulated_fail_closed",
          mustUseOperationalPresidio: true,
          mustAskForVerification: true,
        },
        controlledSources: { regulatedCoverage: "missing" },
        sourceHierarchy: {
          mode: "regulated_prudent",
          verificationMoves: ["coinvolgere responsabile HACCP o referente competente"],
        },
      },
    }),
  ];
}

function buildPromptBlock(rehearsal: NoraSourceDisclosureRehearsal) {
  return [
    "NORA_SOURCE_DISCLOSURE_REHEARSAL",
    `- version: ${rehearsal.version}`,
    "- Scopo: provare quando Nora deve mostrare 'Da dove arriva' e quando invece deve usare 'Da verificare'.",
    `- tenant_id: ${rehearsal.tenantId || "unknown"}`,
    `- verdict: ${rehearsal.verdict}`,
    `- casi_controllati: ${rehearsal.checkedCases.join(", ")}`,
    `- casi_passati: ${rehearsal.passedCases.join(", ") || "none"}`,
    `- casi_warning: ${rehearsal.warningCases.join(", ") || "none"}`,
    `- solo_quando_utile: ${rehearsal.allUsefulOnly}`,
    `- massimo_quattro_origini: ${rehearsal.allMaxFourOrigins}`,
    `- web_separato: ${rehearsal.allSeparateWeb}`,
    `- niente_fonti_finte: ${rehearsal.allBlockFakeSources}`,
    `- regolati_con_verifica: ${rehearsal.allRegulatedVerified}`,
    rehearsal.warnings.length
      ? `- warnings: ${rehearsal.warnings.join(", ")}`
      : "- warnings: none",
    `- sintesi: ${rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraSourceDisclosureRehearsal(args: {
  restaurantId?: string | null;
} = {}): NoraSourceDisclosureRehearsal {
  const cases = buildCases();
  const checkedCases = cases.map((item) => item.key);
  const passedCases = cases.filter((item) => item.pass).map((item) => item.key);
  const warningCases = cases.filter((item) => !item.pass).map((item) => item.key);
  const warnings = cases.flatMap((item) =>
    item.warnings.map((warning) => `${item.key}:${warning}`),
  );
  const allUsefulOnly = !warnings.some((warning) =>
    warning.includes("not_useful_only"),
  );
  const allMaxFourOrigins = !warnings.some((warning) =>
    warning.includes("too_many_origins"),
  );
  const allSeparateWeb = !warnings.some((warning) =>
    warning.includes("web_not_separated"),
  );
  const allBlockFakeSources = !warnings.some((warning) =>
    warning.includes("fake_source_risk"),
  );
  const allRegulatedVerified = !warnings.some((warning) =>
    warning.includes("regulated_without_verification"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "source_disclosure_rehearsal:pass"
      : `source_disclosure_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: NoraSourceDisclosureRehearsal = {
    shouldUse: true,
    version: "N.web.source_disclosure.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allUsefulOnly,
    allMaxFourOrigins,
    allSeparateWeb,
    allBlockFakeSources,
    allRegulatedVerified,
    warnings,
    summary,
    promptBlock: "",
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock(rehearsal),
  };
}
