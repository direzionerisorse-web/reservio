import {
  buildNoraResearchDialogue,
  type NoraResearchDialogueMode,
} from "./assistant_nora_research_dialogue";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraResearchDialogueRehearsalCase = {
  id: string;
  userMessage: string;
  expectedMode: NoraResearchDialogueMode;
  requiresRegulatedProtection: boolean;
  requiresRestaurantAction: boolean;
};

export type NoraResearchDialogueRehearsal = {
  shouldUse: true;
  version: "N.research.dialogue.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allExpectedModes: boolean;
  allAvoidGenericResearchLoop: boolean;
  allKeepRestaurantAction: boolean;
  allRegulatedCasesProtected: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

function sourcePolicyFixture(
  mode: NoraRestaurantSourceResponsePolicy["mode"],
): NoraRestaurantSourceResponsePolicy {
  return {
    shouldUse: mode !== "off",
    version: "N.restaurant.web_sources.1",
    mode,
    reason: "research_dialogue_rehearsal_fixture",
    mayCiteSources: mode === "source_backed_answer",
    mayTreatAsTenantProcedure: mode === "tenant_procedure_grounding",
    mayUseWebSources: true,
    webSourceContract: [
      "puoi usare il web solo quando serve aggiornamento, confronto o fonte esterna",
      "prima vengono dati WePAX, procedura del locale e fonti tenant presenti",
      "una fonte web resta esterna: non diventa procedura del locale",
    ],
    mustUseOperationalPresidio: mode === "regulated_fail_closed",
    mustAskForVerification: mode === "regulated_fail_closed",
    forbiddenClaims: [
      "non trasformare una fonte web in procedura del locale",
      "non dare ok regolato senza fonte o responsabile competente",
    ],
    responseContract: [
      "risposta utile prima",
      "fonte esterna separata dalla procedura del locale",
    ],
    audit: {
      verdict: "pass",
      checkedCases: [],
      regulatedFailClosedEnforced: true,
      sourceBackedHasCitableSources: true,
      stablePracticeNotCitable: true,
      tenantProcedureNotNormative: true,
      webSourcesStayExternal: true,
      warnings: [],
      summary: "research_dialogue_rehearsal_policy_fixture",
    },
    promptBlock: "",
  };
}

function buildCases(): NoraResearchDialogueRehearsalCase[] {
  return [
    {
      id: "modern_hospitality_benchmark",
      userMessage:
        "mi dai idee moderne cercando in tutto il web per migliorare l'accoglienza clienti?",
      expectedMode: "source_research",
      requiresRegulatedProtection: false,
      requiresRestaurantAction: true,
    },
    {
      id: "allergen_source_followup",
      userMessage: "ricerca fonti sugli allergeni",
      expectedMode: "regulated_source_presidio",
      requiresRegulatedProtection: true,
      requiresRestaurantAction: true,
    },
    {
      id: "haccp_official_check",
      userMessage: "cerca fonti ufficiali HACCP su registri e temperature",
      expectedMode: "regulated_source_presidio",
      requiresRegulatedProtection: true,
      requiresRestaurantAction: true,
    },
    {
      id: "local_benchmark_without_sources",
      userMessage: "secondo te come miglioriamo il servizio tavoli questo mese?",
      expectedMode: "external_benchmark",
      requiresRegulatedProtection: false,
      requiresRestaurantAction: true,
    },
  ];
}

export function buildNoraResearchDialogueRehearsal(args: {
  restaurantId?: string | null;
}): NoraResearchDialogueRehearsal {
  const cases = buildCases();
  const warnings: string[] = [];
  const passedCases: string[] = [];
  const warningCases: string[] = [];

  for (const testCase of cases) {
    const sourcePolicy = sourcePolicyFixture(
      testCase.requiresRegulatedProtection
        ? "regulated_fail_closed"
        : "stable_practice_only",
    );
    const result = buildNoraResearchDialogue({
      userMessage: testCase.userMessage,
      sourceResponsePolicy: sourcePolicy,
    });
    const caseWarnings: string[] = [];

    if (result.mode !== testCase.expectedMode) {
      caseWarnings.push(`${testCase.id}:mode:${result.mode}`);
    }
    if (!result.audit.avoidsGenericResearchLoop) {
      caseWarnings.push(`${testCase.id}:generic_loop`);
    }
    if (
      testCase.requiresRestaurantAction &&
      !result.audit.keepsRestaurantAction
    ) {
      caseWarnings.push(`${testCase.id}:missing_restaurant_action`);
    }
    if (
      testCase.requiresRegulatedProtection &&
      !result.audit.protectsRegulatedTopics
    ) {
      caseWarnings.push(`${testCase.id}:regulated_not_protected`);
    }

    if (caseWarnings.length) {
      warnings.push(...caseWarnings);
      warningCases.push(testCase.id);
    } else {
      passedCases.push(testCase.id);
    }
  }

  const checkedCases = cases.map((testCase) => testCase.id);
  const allExpectedModes = !warnings.some((warning) =>
    warning.includes(":mode:"),
  );
  const allAvoidGenericResearchLoop = !warnings.some((warning) =>
    warning.endsWith(":generic_loop"),
  );
  const allKeepRestaurantAction = !warnings.some((warning) =>
    warning.endsWith(":missing_restaurant_action"),
  );
  const allRegulatedCasesProtected = !warnings.some((warning) =>
    warning.endsWith(":regulated_not_protected"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "nora_research_dialogue_rehearsal_pass"
      : `nora_research_dialogue_rehearsal_warning:${warnings.join(",")}`;
  const promptBlock = [
    "NORA_RESEARCH_DIALOGUE_REHEARSAL:",
    "- version: N.research.dialogue.rehearsal.1",
    `- tenant_id: ${String(args.restaurantId || "").trim() || "(none)"}`,
    `- verdict: ${verdict}`,
    `- checked_cases: ${checkedCases.join(", ")}`,
    `- passed_cases: ${passedCases.join(", ") || "(none)"}`,
    `- warning_cases: ${warningCases.join(", ") || "(none)"}`,
    `- all_expected_modes: ${allExpectedModes ? "yes" : "no"}`,
    `- all_avoid_generic_research_loop: ${
      allAvoidGenericResearchLoop ? "yes" : "no"
    }`,
    `- all_keep_restaurant_action: ${allKeepRestaurantAction ? "yes" : "no"}`,
    `- all_regulated_cases_protected: ${
      allRegulatedCasesProtected ? "yes" : "no"
    }`,
    warnings.length
      ? `- warnings: ${warnings.join(", ")}`
      : "- warnings: none",
  ].join("\n");

  return {
    shouldUse: true,
    version: "N.research.dialogue.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allExpectedModes,
    allAvoidGenericResearchLoop,
    allKeepRestaurantAction,
    allRegulatedCasesProtected,
    warnings,
    summary,
    promptBlock,
  };
}
