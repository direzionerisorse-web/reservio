import type {
  NoraRestaurantRegulatedAdvisorRouting,
} from "./assistant_restaurant_regulated_advisors";
import type {
  NoraRestaurantSourceResponsePolicy,
} from "./assistant_restaurant_source_response_policy";

export type NoraRestaurantRegulatedResponsePlaybookMode =
  | "off"
  | "regulated_presidio"
  | "tenant_procedure_check"
  | "source_backed_practical";

export type NoraRestaurantRegulatedResponsePlaybook = {
  shouldUse: boolean;
  version: "N.restaurant.7";
  mode: NoraRestaurantRegulatedResponsePlaybookMode;
  reason: string;
  openingMove: string;
  responseMoves: string[];
  forbiddenTone: string[];
  questionDiscipline: string;
  audit: NoraRestaurantRegulatedResponsePlaybookAudit;
  promptBlock: string;
};

export type NoraRestaurantRegulatedResponsePlaybookAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  regulatedPresidioStaysUseful: boolean;
  tenantProcedureNotNormative: boolean;
  sourceBackedRequiresPayloadSources: boolean;
  questionDisciplineEnforced: boolean;
  warnings: string[];
  summary: string;
};

function compactList(values: string[], maxItems: number): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

type NoraRestaurantRegulatedResponsePlaybookWithoutAudit = Omit<
  NoraRestaurantRegulatedResponsePlaybook,
  "audit"
>;

function includesText(values: string[], needle: string): boolean {
  return values.some((value) => value.toLowerCase().includes(needle.toLowerCase()));
}

function buildAuditPolicy(
  mode: NoraRestaurantSourceResponsePolicy["mode"],
): NoraRestaurantSourceResponsePolicy {
  const mayCiteSources = mode === "source_backed_answer";
  const mayTreatAsTenantProcedure =
    mode === "tenant_procedure_grounding" || mode === "source_backed_answer";
  const mustUseOperationalPresidio = mode === "regulated_fail_closed";
  const mustAskForVerification = mode === "regulated_fail_closed";

  return {
    shouldUse: mode !== "off",
    version: "N.restaurant.4",
    mode,
    reason: `audit_fixture_${mode}`,
    mayCiteSources,
    mayTreatAsTenantProcedure,
    mayUseWebSources: true,
    webSourceContract: [
      "prima vengono dati WePAX, procedura del locale e fonti tenant presenti",
      "una fonte web resta esterna: non diventa procedura del locale",
    ],
    mustUseOperationalPresidio,
    mustAskForVerification,
    forbiddenClaims: [],
    responseContract: [],
    audit: {
      verdict: "pass",
      checkedCases: [],
      regulatedFailClosedEnforced: true,
      sourceBackedHasCitableSources: true,
      stablePracticeNotCitable: true,
      tenantProcedureNotNormative: true,
      webSourcesStayExternal: true,
      warnings: [],
      summary: "audit_fixture",
    },
    promptBlock: "",
  };
}

function buildAuditAdvisorRouting(
  doNotDecideAlone: boolean,
): NoraRestaurantRegulatedAdvisorRouting {
  return {
    shouldUse: true,
    version: "N.restaurant.6",
    reason: "audit_fixture_regulated_advisor_routing",
    regulatedTopicLabels: ["HACCP"],
    advisorLabels: ["responsabile HACCP"],
    immediatePresidio: ["bloccare il rischio operativo"],
    evidenceToPrepare: ["registro controllo"],
    escalationLine: "Verifica con responsabile competente.",
    doNotDecideAlone,
    audit: {
      verdict: "pass",
      checkedCases: [],
      allergenRoutesToSalaKitchenHaccp: true,
      foodSafetyRoutesToHaccpWithEvidence: true,
      traceabilityRoutesToSupplierEvidence: true,
      laborRoutesToConsultant: true,
      privacyRoutesToDpoOrReferent: true,
      officialControlsStayFailClosed: true,
      warnings: [],
      summary: "audit_fixture",
    },
    promptBlock: "",
  };
}

function buildNoraRestaurantRegulatedResponsePlaybookWithoutAudit(args: {
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
  regulatedAdvisorRouting?: NoraRestaurantRegulatedAdvisorRouting | null;
}): NoraRestaurantRegulatedResponsePlaybookWithoutAudit {
  const sourcePolicy = args.sourceResponsePolicy ?? null;
  const advisorRouting = args.regulatedAdvisorRouting ?? null;
  const shouldUse =
    !!advisorRouting?.shouldUse ||
    sourcePolicy?.mode === "regulated_fail_closed" ||
    sourcePolicy?.mode === "tenant_procedure_grounding" ||
    sourcePolicy?.mode === "source_backed_answer";

  if (!shouldUse) {
    return {
      shouldUse: false,
      version: "N.restaurant.7",
      mode: "off",
      reason: "no_regulated_response_playbook_needed",
      openingMove: "",
      responseMoves: [],
      forbiddenTone: [],
      questionDiscipline: "",
      promptBlock: "",
    };
  }

  const mode: NoraRestaurantRegulatedResponsePlaybookMode =
    sourcePolicy?.mode === "source_backed_answer"
      ? "source_backed_practical"
      : sourcePolicy?.mode === "tenant_procedure_grounding"
        ? "tenant_procedure_check"
        : "regulated_presidio";
  const reason =
    mode === "source_backed_practical"
      ? "regulated_or_procedural_answer_has_citable_source_context"
      : mode === "tenant_procedure_check"
        ? "tenant_procedure_available_but_not_normative_source"
        : "regulated_topic_needs_practical_presidio_without_normative_claim";
  const openingMove =
    mode === "source_backed_practical"
      ? "Apri dal punto operativo per il locale, poi appoggia la risposta solo alle fonti presenti nel payload."
      : mode === "tenant_procedure_check"
        ? "Apri dalla procedura o standard del locale, chiarendo che va confermata se diventa obbligo o normativa."
        : "Apri dal rischio da mettere in sicurezza adesso, senza dare via libera normativo.";
  const responseMoves = compactList(
    [
      "dire cosa fermare, isolare o non promettere subito",
      "indicare chi deve confermare nel locale o con consulente/fonte ufficiale",
      "dire quali evidenze preparare prima di decidere",
      "se serve una domanda, farne una sola e concreta",
      "chiudere con la prossima mossa utile del turno",
      mode === "source_backed_practical"
        ? "citare solo fonti realmente presenti nel payload"
        : "",
      mode === "tenant_procedure_check"
        ? "trattare standard/procedure tenant come pratica del locale, non come legge"
        : "",
    ],
    8,
  );
  const forbiddenTone = compactList(
    [
      "non fare elenco burocratico freddo",
      "non dire 'secondo normativa' senza fonte citabile",
      "non sostituirti a consulente del lavoro, DPO, responsabile HACCP, ASL o NAS",
      "non trasformare il fail-closed in un rifiuto secco: resta utile sul presidio",
      "non inventare soglie, scadenze, obblighi, sanzioni o procedure tenant",
    ],
    8,
  );
  const questionDiscipline =
    advisorRouting?.doNotDecideAlone || sourcePolicy?.mustAskForVerification
      ? "Se manca il dato decisivo, fai una sola domanda operativa o indica una verifica precisa prima di procedere."
      : "Evita domande inutili: dai la prossima mossa pratica se i dati bastano.";

  const promptBlock = [
    "NORA_RESTAURANT_REGULATED_RESPONSE_PLAYBOOK",
    "- version: N.restaurant.7",
    `- mode: ${mode}`,
    `- reason: ${reason}`,
    "- Scopo: trasformare policy fonti e routing regolato in una risposta viva, pratica e da ristoratore.",
    `APERTURA_RISPOSTA: ${openingMove}`,
    responseMoves.length
      ? ["MOSSE_RISPOSTA:", ...responseMoves.map((line) => `- ${line}`)].join("\n")
      : "MOSSE_RISPOSTA:\n- Nessuna mossa regolata attiva.",
    forbiddenTone.length
      ? ["TONO_DA_EVITARE:", ...forbiddenTone.map((line) => `- ${line}`)].join("\n")
      : "TONO_DA_EVITARE:\n- Nessun divieto aggiuntivo.",
    `DISCIPLINA_DOMANDE: ${questionDiscipline}`,
  ].join("\n");

  return {
    shouldUse: true,
    version: "N.restaurant.7",
    mode,
    reason,
    openingMove,
    responseMoves,
    forbiddenTone,
    questionDiscipline,
    promptBlock,
  };
}

function buildNoraRestaurantRegulatedResponsePlaybookAudit():
  NoraRestaurantRegulatedResponsePlaybookAudit {
  const regulatedPresidio =
    buildNoraRestaurantRegulatedResponsePlaybookWithoutAudit({
      sourceResponsePolicy: buildAuditPolicy("regulated_fail_closed"),
      regulatedAdvisorRouting: buildAuditAdvisorRouting(true),
    });
  const tenantProcedure =
    buildNoraRestaurantRegulatedResponsePlaybookWithoutAudit({
      sourceResponsePolicy: buildAuditPolicy("tenant_procedure_grounding"),
      regulatedAdvisorRouting: buildAuditAdvisorRouting(false),
    });
  const sourceBacked =
    buildNoraRestaurantRegulatedResponsePlaybookWithoutAudit({
      sourceResponsePolicy: buildAuditPolicy("source_backed_answer"),
      regulatedAdvisorRouting: buildAuditAdvisorRouting(false),
    });

  const regulatedPresidioStaysUseful =
    regulatedPresidio.mode === "regulated_presidio" &&
    regulatedPresidio.openingMove.includes("rischio") &&
    includesText(regulatedPresidio.responseMoves, "evidenze") &&
    includesText(regulatedPresidio.forbiddenTone, "rifiuto secco");
  const tenantProcedureNotNormative =
    tenantProcedure.mode === "tenant_procedure_check" &&
    tenantProcedure.openingMove.includes("procedura") &&
    includesText(tenantProcedure.responseMoves, "non come legge") &&
    includesText(tenantProcedure.forbiddenTone, "secondo normativa");
  const sourceBackedRequiresPayloadSources =
    sourceBacked.mode === "source_backed_practical" &&
    sourceBacked.openingMove.includes("fonti presenti nel payload") &&
    includesText(sourceBacked.responseMoves, "citare solo fonti");
  const questionDisciplineEnforced =
    regulatedPresidio.questionDiscipline.includes("una sola domanda") &&
    tenantProcedure.questionDiscipline.includes("Evita domande inutili");

  const warnings: string[] = [];
  if (!regulatedPresidioStaysUseful) {
    warnings.push("regulated_presidio_not_useful_or_not_fail_closed");
  }
  if (!tenantProcedureNotNormative) {
    warnings.push("tenant_procedure_playbook_allows_normative_tone");
  }
  if (!sourceBackedRequiresPayloadSources) {
    warnings.push("source_backed_playbook_does_not_require_payload_sources");
  }
  if (!questionDisciplineEnforced) {
    warnings.push("question_discipline_not_enforced");
  }

  const checkedCases = [
    "regulated_presidio_stays_useful",
    "tenant_procedure_not_normative",
    "source_backed_requires_payload_sources",
    "question_discipline_enforced",
  ];
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "regulated_response_playbook_guardrails_pass"
      : `regulated_response_playbook_guardrails_warning:${warnings.join(",")}`;

  return {
    verdict,
    checkedCases,
    regulatedPresidioStaysUseful,
    tenantProcedureNotNormative,
    sourceBackedRequiresPayloadSources,
    questionDisciplineEnforced,
    warnings,
    summary,
  };
}

export function buildNoraRestaurantRegulatedResponsePlaybook(args: {
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
  regulatedAdvisorRouting?: NoraRestaurantRegulatedAdvisorRouting | null;
}): NoraRestaurantRegulatedResponsePlaybook {
  return {
    ...buildNoraRestaurantRegulatedResponsePlaybookWithoutAudit(args),
    audit: buildNoraRestaurantRegulatedResponsePlaybookAudit(),
  };
}
