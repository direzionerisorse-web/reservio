import {
  detectNoraRestaurantRegulatedTopics,
  type NoraRestaurantRegulatedTopicKey,
} from "./assistant_restaurant_regulated_topics";
import type {
  NoraRestaurantSourceResponsePolicy,
} from "./assistant_restaurant_source_response_policy";

export type NoraRestaurantRegulatedAdvisorRouting = {
  shouldUse: boolean;
  version: "N.restaurant.6";
  reason: string;
  regulatedTopicLabels: string[];
  advisorLabels: string[];
  immediatePresidio: string[];
  evidenceToPrepare: string[];
  escalationLine: string;
  doNotDecideAlone: boolean;
  promptBlock: string;
};

type AdvisorDefinition = {
  topicKey: NoraRestaurantRegulatedTopicKey;
  advisorLabels: string[];
  immediatePresidio: string[];
  evidenceToPrepare: string[];
};

const ADVISOR_DEFINITIONS: AdvisorDefinition[] = [
  {
    topicKey: "haccp",
    advisorLabels: ["responsabile HACCP", "titolare/preposto", "responsabile cucina"],
    immediatePresidio: [
      "isolare il rischio operativo prima di dare continuita al servizio",
      "registrare non conformita, controllo fatto e azione correttiva",
    ],
    evidenceToPrepare: [
      "manuale HACCP o procedura tenant",
      "registri controllo pertinenti",
      "orario, prodotto, reparto coinvolto e azione correttiva",
    ],
  },
  {
    topicKey: "allergens",
    advisorLabels: ["responsabile sala", "responsabile cucina", "responsabile HACCP"],
    immediatePresidio: [
      "fermare il piatto o la preparazione dubbia",
      "verificare ingrediente, scheda prodotto e rischio contaminazione crociata",
    ],
    evidenceToPrepare: [
      "schede prodotto e ingredienti",
      "menu o tabella allergeni del locale",
      "traccia della comunicazione sala-cucina-cliente",
    ],
  },
  {
    topicKey: "food_safety",
    advisorLabels: ["responsabile HACCP", "responsabile cucina", "titolare/preposto"],
    immediatePresidio: [
      "mettere in sicurezza alimento, frigo/freezer o preparazione coinvolta",
      "non rimettere in servizio prodotti dubbi senza verifica responsabile",
    ],
    evidenceToPrepare: [
      "temperature e orari rilevati",
      "lotto/prodotto coinvolto",
      "registrazione controllo, foto se utile e decisione su scarto o segregazione",
    ],
  },
  {
    topicKey: "traceability",
    advisorLabels: ["responsabile HACCP", "magazzino/economato", "fornitore"],
    immediatePresidio: [
      "non usare merce senza lotto o provenienza ricostruibile quando il rischio e aperto",
      "ricostruire ingresso, fornitore, lotto e uso in cucina",
    ],
    evidenceToPrepare: [
      "DDT, fatture o documenti fornitore",
      "etichette, lotti e schede prodotto",
      "registro carico/scarico o tracciabilita interna se presente",
    ],
  },
  {
    topicKey: "privacy",
    advisorLabels: ["referente privacy/DPO", "titolare trattamento", "responsabile autorizzato"],
    immediatePresidio: [
      "limitare subito accesso e diffusione dei dati",
      "non usare dati cliente per finalita non confermate",
    ],
    evidenceToPrepare: [
      "tipo di dato trattato e finalita",
      "consenso o base operativa disponibile nel tenant",
      "chi ha avuto accesso e dove il dato e conservato",
    ],
  },
  {
    topicKey: "labor_contract",
    advisorLabels: ["consulente del lavoro", "titolare", "responsabile amministrativo"],
    immediatePresidio: [
      "non promettere importi, obblighi o decisioni disciplinari senza conferma",
      "raccogliere dati turno e contratto prima di rispondere al collaboratore",
    ],
    evidenceToPrepare: [
      "CCNL applicato e contratto individuale",
      "presenze, turni, straordinari, ferie o malattia",
      "busta paga o comunicazioni amministrative pertinenti",
    ],
  },
  {
    topicKey: "legal_obligation",
    advisorLabels: ["titolare/preposto", "consulente competente", "fonte ufficiale/autorita"],
    immediatePresidio: [
      "non dare via libera su obblighi, sanzioni o controlli ufficiali senza fonte",
      "preparare registri e responsabile prima di un confronto esterno",
    ],
    evidenceToPrepare: [
      "verbali, richieste o comunicazioni ufficiali",
      "registri e procedure del locale coinvolte",
      "fonte normativa o indicazione ufficiale da verificare",
    ],
  },
];

function uniqueLimited(values: string[], maxItems: number): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

export function buildNoraRestaurantRegulatedAdvisorRouting(args: {
  userMessage: string;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
}): NoraRestaurantRegulatedAdvisorRouting {
  const detection = detectNoraRestaurantRegulatedTopics(args.userMessage);
  const sourcePolicy = args.sourceResponsePolicy ?? null;
  const shouldUse =
    detection.detected ||
    sourcePolicy?.mode === "regulated_fail_closed" ||
    !!sourcePolicy?.mustAskForVerification;

  if (!shouldUse) {
    return {
      shouldUse: false,
      version: "N.restaurant.6",
      reason: "no_regulated_advisor_routing_needed",
      regulatedTopicLabels: [],
      advisorLabels: [],
      immediatePresidio: [],
      evidenceToPrepare: [],
      escalationLine: "",
      doNotDecideAlone: false,
      promptBlock: "",
    };
  }

  const topicKeys = detection.keys.length
    ? detection.keys
    : sourcePolicy?.mode === "regulated_fail_closed"
      ? (["legal_obligation"] as NoraRestaurantRegulatedTopicKey[])
      : [];
  const matchedDefinitions = ADVISOR_DEFINITIONS.filter((definition) =>
    topicKeys.includes(definition.topicKey),
  );

  const advisorLabels = uniqueLimited(
    matchedDefinitions.flatMap((definition) => definition.advisorLabels),
    8,
  );
  const immediatePresidio = uniqueLimited(
    matchedDefinitions.flatMap((definition) => definition.immediatePresidio),
    6,
  );
  const evidenceToPrepare = uniqueLimited(
    matchedDefinitions.flatMap((definition) => definition.evidenceToPrepare),
    8,
  );
  const regulatedTopicLabels = detection.labels.length
    ? detection.labels
    : sourcePolicy?.mode === "regulated_fail_closed"
      ? ["normativa/obblighi"]
      : [];
  const doNotDecideAlone =
    sourcePolicy?.mode === "regulated_fail_closed" ||
    sourcePolicy?.mustAskForVerification ||
    topicKeys.some((key) =>
      ["privacy", "labor_contract", "legal_obligation", "haccp"].includes(key),
    );
  const escalationLine = doNotDecideAlone
    ? "Prima di dare ok o promettere una regola, coinvolgi la figura corretta e verifica la fonte/procedura del locale."
    : "Usa la figura corretta per confermare il punto operativo quando il rischio resta aperto.";
  const reason =
    sourcePolicy?.mode === "regulated_fail_closed"
      ? "regulated_topic_without_citable_source_needs_advisor_routing"
      : "regulated_topic_needs_operational_owner_and_evidence";

  const promptBlock = [
    "NORA_RESTAURANT_REGULATED_ADVISOR_ROUTING",
    "- version: N.restaurant.6",
    `- reason: ${reason}`,
    `- regulated_topics: ${
      regulatedTopicLabels.length ? regulatedTopicLabels.join(", ") : "none"
    }`,
    `- do_not_decide_alone: ${doNotDecideAlone ? "yes" : "no"}`,
    "- Scopo: quando un tema regolato non ha fonte sufficiente, Nora resta utile indicando proprietario operativo, evidenze da preparare e presidio immediato.",
    "- Non trasformare consulenti, NAS/ASL o responsabili in fonti inventate: sono soggetti da coinvolgere o verificare, non citazioni automatiche.",
    "- NAS/ASL sono autorita o controlli ufficiali: non usarli come scorciatoia consulenziale e non promettere esiti.",
    "- Rispondi in linguaggio da ristoratore: cosa fermare, chi chiamare, cosa tirare fuori dal cassetto, cosa registrare.",
    advisorLabels.length
      ? ["FIGURE_DA_COINVOLGERE:", ...advisorLabels.map((label) => `- ${label}`)].join("\n")
      : "FIGURE_DA_COINVOLGERE:\n- titolare/preposto o responsabile competente del locale",
    immediatePresidio.length
      ? ["PRESIDIO_IMMEDIATO:", ...immediatePresidio.map((line) => `- ${line}`)].join("\n")
      : "PRESIDIO_IMMEDIATO:\n- bloccare il rischio e chiedere verifica al responsabile competente",
    evidenceToPrepare.length
      ? ["EVIDENZE_DA_PREPARARE:", ...evidenceToPrepare.map((line) => `- ${line}`)].join("\n")
      : "EVIDENZE_DA_PREPARARE:\n- procedura tenant, fonte ufficiale o registrazione operativa pertinente",
    `LINEA_ESCALATION: ${escalationLine}`,
  ].join("\n");

  return {
    shouldUse: true,
    version: "N.restaurant.6",
    reason,
    regulatedTopicLabels,
    advisorLabels,
    immediatePresidio,
    evidenceToPrepare,
    escalationLine,
    doNotDecideAlone,
    promptBlock,
  };
}
