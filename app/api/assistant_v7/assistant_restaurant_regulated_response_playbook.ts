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
  promptBlock: string;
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

export function buildNoraRestaurantRegulatedResponsePlaybook(args: {
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
  regulatedAdvisorRouting?: NoraRestaurantRegulatedAdvisorRouting | null;
}): NoraRestaurantRegulatedResponsePlaybook {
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
