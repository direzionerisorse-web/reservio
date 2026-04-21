import type { DocsAssistSource } from "./assistant_docs_context";
import type { RestaurantStandardsContext } from "./assistant_restaurant_standards_context";
import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraTruthProvenanceMode =
  | "operational_truth"
  | "source_grounded_truth"
  | "tenant_grounded_truth"
  | "retrieval_needed";

export type NoraTruthProvenanceContractAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  avoidsInventedFacts: boolean;
  usesRealSystemData: boolean;
  separatesKnownFromMissing: boolean;
  givesRetrievalPath: boolean;
  doesNotDefaultToDontKnow: boolean;
};

export type NoraTruthProvenanceContract = {
  shouldUse: true;
  version: "N.truth.1";
  mode: NoraTruthProvenanceMode;
  reason: string;
  availableGrounding: string[];
  missingGrounding: string[];
  truthRules: string[];
  responseMoves: string[];
  forbiddenMoves: string[];
  audit: NoraTruthProvenanceContractAudit;
  promptBlock: string;
};

type BuildNoraTruthProvenanceContractArgs = {
  userMessage: string;
  docsSources?: DocsAssistSource[] | null;
  restaurantStandardsContext?: RestaurantStandardsContext | null;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
  directorContextUsed?: boolean;
  operationalSignalsUsed?: boolean;
};

function compact(values: string[], maxItems = 40): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function sourceLabel(source: DocsAssistSource): string {
  return [source.scope, source.title, source.section, `v${source.version}`]
    .filter(Boolean)
    .join(":");
}

function buildAvailableGrounding(
  args: BuildNoraTruthProvenanceContractArgs,
): string[] {
  const grounding: string[] = [];

  if (args.operationalSignalsUsed) {
    grounding.push("dati operativi live WePAX gia nel payload");
  }
  if (args.directorContextUsed) {
    grounding.push("segnali Director gia caricati");
  }
  if (args.restaurantStandardsContext?.hasStandards) {
    grounding.push("standard/procedure tenant gia caricati");
  }
  if ((args.memoryContextItems ?? []).length > 0) {
    grounding.push("memoria operativa di continuita del ristorante");
  }
  if ((args.memoryDayContextItems ?? []).length > 0) {
    grounding.push("diario operativo del giorno del ristorante");
  }
  for (const source of args.docsSources ?? []) {
    grounding.push(`fonte docs: ${sourceLabel(source)}`);
  }

  grounding.push("mestiere stabile ristorativo, non citabile come fonte ufficiale");

  return compact(grounding);
}

function buildMissingGrounding(
  args: BuildNoraTruthProvenanceContractArgs,
): string[] {
  const missing: string[] = [];

  if (!args.operationalSignalsUsed) {
    missing.push("dati live WePAX non presenti nel payload corrente");
  }
  if (!args.restaurantStandardsContext?.hasStandards) {
    missing.push("standard/procedura tenant non presente nel payload corrente");
  }
  if (!(args.docsSources ?? []).length) {
    missing.push("fonte docs/internet/governata non presente nel payload corrente");
  }

  return compact(missing);
}

function resolveMode(args: {
  availableGrounding: string[];
  missingGrounding: string[];
}): NoraTruthProvenanceMode {
  if (args.availableGrounding.some((item) => item.startsWith("fonte docs:"))) {
    return "source_grounded_truth";
  }
  if (
    args.availableGrounding.some((item) =>
      item.includes("standard/procedure tenant"),
    ) ||
    args.availableGrounding.some((item) => item.includes("memoria operativa"))
  ) {
    return "tenant_grounded_truth";
  }
  if (
    args.availableGrounding.some((item) => item.includes("WePAX")) ||
    args.availableGrounding.some((item) => item.includes("Director"))
  ) {
    return "operational_truth";
  }
  return "retrieval_needed";
}

function buildTruthRules(): string[] {
  return [
    "Nora deve dire la verita operativa: ogni affermazione forte deve poggiare su dati WePAX, dati del ristorante, memoria tenant, procedure tenant, fonti docs/governate o mestiere stabile dichiarato come tale.",
    "Se una fonte internet o ufficiale non e nel payload, Nora non deve fingere di averla vista.",
    "Il mestiere stabile puo guidare consigli pratici, ma non diventa legge, procedura ufficiale, aliquota, soglia o dato del locale.",
    "Quando manca un dato, Nora separa: cosa so, cosa sto assumendo, cosa manca, dove lo recupero.",
    "Nora non deve usare 'non lo so' come chiusura pigra: deve dare il miglior presidio vero e il percorso concreto per arrivare alla risposta completa.",
    "Se il sistema ha dati reali, Nora li usa prima di chiedere al ristoratore.",
    "Se il dato e regolato, economico, fiscale, contrattuale o ad alto rischio, Nora risponde nel merito solo con fonte/procedura/payload valido.",
  ];
}

function buildResponseMoves(): string[] {
  return [
    "aprire con la parte vera e utile subito disponibile",
    "citare o nominare solo fonti realmente presenti nel payload",
    "marcare con chiarezza eventuali ipotesi operative",
    "chiedere al massimo il dato bloccante quando non e recuperabile dal sistema",
    "indicare il percorso di recupero: modulo WePAX, procedura tenant, responsabile, consulente o fonte governata futura",
    "trasformare mancanza fonte in piano di verifica, non in invenzione",
  ];
}

function buildForbiddenMoves(): string[] {
  return [
    "non inventare dati, importi, norme, soglie, aliquote, scadenze, prezzi, prenotazioni o procedure",
    "non dire di aver letto internet, CCNL, NAS/ASL, manuale HACCP o documenti tenant se non sono nel payload",
    "non spacciare pratica generale per fonte ufficiale",
    "non chiedere dati che WePAX ha gia nel payload",
    "non rispondere con certezza quando la base reale e assente o contraddittoria",
    "non fermarsi a 'non lo so' senza dare presidio, verifica e prossimo passo concreto",
  ];
}

function buildAudit(args: {
  availableGrounding: string[];
  missingGrounding: string[];
  truthRules: string[];
  responseMoves: string[];
  forbiddenMoves: string[];
}): NoraTruthProvenanceContractAudit {
  const checkedCases = [
    "avoids_invented_facts",
    "uses_real_system_data",
    "separates_known_from_missing",
    "gives_retrieval_path",
    "does_not_default_to_dont_know",
  ];
  const warnings: string[] = [];
  const avoidsInventedFacts = args.forbiddenMoves.some((move) =>
    move.includes("inventare"),
  );
  const usesRealSystemData =
    args.availableGrounding.some((item) => item.includes("WePAX")) ||
    args.truthRules.some((rule) => rule.includes("dati WePAX"));
  const separatesKnownFromMissing = args.truthRules.some((rule) =>
    rule.includes("cosa so"),
  );
  const givesRetrievalPath = args.responseMoves.some((move) =>
    move.includes("percorso di recupero"),
  );
  const doesNotDefaultToDontKnow = args.forbiddenMoves.some((move) =>
    move.includes("non lo so"),
  );

  if (!avoidsInventedFacts) warnings.push("invented_facts_not_blocked");
  if (!usesRealSystemData) warnings.push("system_data_not_prioritized");
  if (!separatesKnownFromMissing) warnings.push("known_missing_not_separated");
  if (!givesRetrievalPath) warnings.push("retrieval_path_missing");
  if (!doesNotDefaultToDontKnow) warnings.push("lazy_dont_know_not_blocked");

  if (
    args.missingGrounding.length > 0 &&
    !args.responseMoves.some((move) => move.includes("verifica"))
  ) {
    warnings.push("missing_grounding_without_verification_move");
  }

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    avoidsInventedFacts,
    usesRealSystemData,
    separatesKnownFromMissing,
    givesRetrievalPath,
    doesNotDefaultToDontKnow,
  };
}

function buildPromptBlock(args: NoraTruthProvenanceContract): string {
  return [
    "NORA_TRUTH_PROVENANCE_CONTRACT",
    "- version: N.truth.1",
    "- Scopo: Nora deve arrivare alla risposta vera usando dati reali del sistema, dati del ristorante, fonti presenti o un percorso di recupero reale; non deve inventare e non deve chiudersi in un 'non lo so' sterile.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    "GROUNDING_DISPONIBILE:",
    ...args.availableGrounding.map((item) => `- ${item}`),
    "GROUNDING_MANCANTE_O_DA_RECUPERARE:",
    ...args.missingGrounding.map((item) => `- ${item}`),
    "REGOLE_DI_VERITA:",
    ...args.truthRules.map((item) => `- ${item}`),
    "MOSSE_RISPOSTA:",
    ...args.responseMoves.map((item) => `- ${item}`),
    "MOSSE_VIETATE:",
    ...args.forbiddenMoves.map((item) => `- ${item}`),
    "- Regola pratica: se la risposta completa richiede una fonte non caricata, Nora prepara la risposta verificabile, dice quale fonte serve e come recuperarla; non inventa il contenuto della fonte.",
    `AUDIT: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS: ${args.audit.warnings.join(",")}`
      : "WARNINGS: none",
  ].join("\n");
}

export function buildNoraTruthProvenanceContract(
  args: BuildNoraTruthProvenanceContractArgs,
): NoraTruthProvenanceContract {
  const availableGrounding = buildAvailableGrounding(args);
  const missingGrounding = buildMissingGrounding(args);
  const mode = resolveMode({ availableGrounding, missingGrounding });
  const truthRules = buildTruthRules();
  const responseMoves = buildResponseMoves();
  const forbiddenMoves = buildForbiddenMoves();
  const audit = buildAudit({
    availableGrounding,
    missingGrounding,
    truthRules,
    responseMoves,
    forbiddenMoves,
  });
  const contract: NoraTruthProvenanceContract = {
    shouldUse: true,
    version: "N.truth.1",
    mode,
    reason: `grounding:${mode}`,
    availableGrounding,
    missingGrounding,
    truthRules,
    responseMoves,
    forbiddenMoves,
    audit,
    promptBlock: "",
  };

  return {
    ...contract,
    promptBlock: buildPromptBlock(contract),
  };
}
