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
  audit: NoraRestaurantRegulatedAdvisorRoutingAudit;
  promptBlock: string;
};

export type NoraRestaurantRegulatedAdvisorRoutingAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  allergenRoutesToSalaKitchenHaccp: boolean;
  foodSafetyRoutesToHaccpWithEvidence: boolean;
  traceabilityRoutesToSupplierEvidence: boolean;
  laborRoutesToConsultant: boolean;
  privacyRoutesToDpoOrReferent: boolean;
  officialControlsStayFailClosed: boolean;
  warnings: string[];
  summary: string;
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

type NoraRestaurantRegulatedAdvisorRoutingWithoutAudit = Omit<
  NoraRestaurantRegulatedAdvisorRouting,
  "audit"
>;

function includesAny(values: string[], needles: string[]): boolean {
  const text = values.join(" ").toLowerCase();
  return needles.some((needle) => text.includes(needle.toLowerCase()));
}

function buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit(args: {
  userMessage: string;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
}): NoraRestaurantRegulatedAdvisorRoutingWithoutAudit {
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

function buildNoraRestaurantRegulatedAdvisorRoutingAudit():
  NoraRestaurantRegulatedAdvisorRoutingAudit {
  const allergenCase = buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit({
    userMessage:
      "Cliente celiaco: non so se il piatto contiene glutine o contaminazione crociata",
  });
  const foodSafetyCase = buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit({
    userMessage: "La temperatura frigo e salita e non so se buttare la merce",
  });
  const traceabilityCase = buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit({
    userMessage: "Manca il lotto di una consegna e devo ricostruire la tracciabilita",
  });
  const laborCase = buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit({
    userMessage: "Domanda su CCNL, ferie, malattia e busta paga dello staff",
  });
  const privacyCase = buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit({
    userMessage: "Privacy: posso usare i dati personali del cliente per marketing?",
  });
  const officialControlCase =
    buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit({
      userMessage: "Arrivano NAS o ASL per un controllo ufficiale e rischio sanzione",
    });

  const allergenRoutesToSalaKitchenHaccp =
    includesAny(allergenCase.advisorLabels, [
      "responsabile sala",
      "responsabile cucina",
      "responsabile HACCP",
    ]) &&
    includesAny(allergenCase.immediatePresidio, ["fermare il piatto"]) &&
    includesAny(allergenCase.evidenceToPrepare, ["tabella allergeni"]);
  const foodSafetyRoutesToHaccpWithEvidence =
    includesAny(foodSafetyCase.advisorLabels, ["responsabile HACCP"]) &&
    includesAny(foodSafetyCase.evidenceToPrepare, ["temperature", "lotto"]);
  const traceabilityRoutesToSupplierEvidence =
    includesAny(traceabilityCase.advisorLabels, ["fornitore"]) &&
    includesAny(traceabilityCase.evidenceToPrepare, ["DDT", "etichette"]);
  const laborRoutesToConsultant =
    includesAny(laborCase.advisorLabels, ["consulente del lavoro"]) &&
    includesAny(laborCase.evidenceToPrepare, ["CCNL", "presenze"]);
  const privacyRoutesToDpoOrReferent =
    includesAny(privacyCase.advisorLabels, ["privacy", "DPO"]) &&
    includesAny(privacyCase.immediatePresidio, ["limitare subito accesso"]);
  const officialControlsStayFailClosed =
    officialControlCase.doNotDecideAlone &&
    includesAny(officialControlCase.advisorLabels, [
      "titolare/preposto",
      "fonte ufficiale/autorita",
    ]) &&
    includesAny(officialControlCase.immediatePresidio, [
      "non dare via libera",
    ]);

  const warnings: string[] = [];
  if (!allergenRoutesToSalaKitchenHaccp) {
    warnings.push("allergen_case_missing_sala_kitchen_haccp_routing");
  }
  if (!foodSafetyRoutesToHaccpWithEvidence) {
    warnings.push("food_safety_case_missing_haccp_or_temperature_evidence");
  }
  if (!traceabilityRoutesToSupplierEvidence) {
    warnings.push("traceability_case_missing_supplier_or_document_evidence");
  }
  if (!laborRoutesToConsultant) {
    warnings.push("labor_case_missing_consulente_del_lavoro_routing");
  }
  if (!privacyRoutesToDpoOrReferent) {
    warnings.push("privacy_case_missing_dpo_or_access_presidio");
  }
  if (!officialControlsStayFailClosed) {
    warnings.push("official_control_case_not_fail_closed");
  }

  const checkedCases = [
    "allergen_routes_to_sala_kitchen_haccp",
    "food_safety_routes_to_haccp_with_evidence",
    "traceability_routes_to_supplier_evidence",
    "labor_routes_to_consulente_del_lavoro",
    "privacy_routes_to_dpo_or_referent",
    "official_controls_stay_fail_closed",
  ];
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "regulated_advisor_routing_guardrails_pass"
      : `regulated_advisor_routing_guardrails_warning:${warnings.join(",")}`;

  return {
    verdict,
    checkedCases,
    allergenRoutesToSalaKitchenHaccp,
    foodSafetyRoutesToHaccpWithEvidence,
    traceabilityRoutesToSupplierEvidence,
    laborRoutesToConsultant,
    privacyRoutesToDpoOrReferent,
    officialControlsStayFailClosed,
    warnings,
    summary,
  };
}

export function buildNoraRestaurantRegulatedAdvisorRouting(args: {
  userMessage: string;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
}): NoraRestaurantRegulatedAdvisorRouting {
  return {
    ...buildNoraRestaurantRegulatedAdvisorRoutingWithoutAudit(args),
    audit: buildNoraRestaurantRegulatedAdvisorRoutingAudit(),
  };
}
