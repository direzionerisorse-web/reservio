import type {
  NoraRestaurantRegulatedAdvisorRouting,
} from "./assistant_restaurant_regulated_advisors";
import type {
  NoraRestaurantRegulatedChainProbe,
} from "./assistant_restaurant_regulated_chain_probe";
import type {
  NoraRestaurantRegulatedChainLiveProbe,
} from "./assistant_restaurant_regulated_chain_live_probe";
import type {
  NoraRestaurantRegulatedResponsePlaybook,
} from "./assistant_restaurant_regulated_response_playbook";
import type {
  NoraRestaurantSourceResponsePolicy,
} from "./assistant_restaurant_source_response_policy";

export type NoraRestaurantRegulatedFinalResponseMode =
  | "off"
  | "regulated_presidio_practical"
  | "tenant_procedure_guarded"
  | "source_backed_practical"
  | "stable_practice_only";

export type NoraRestaurantRegulatedFinalResponseContractAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  regulatedPresidioHasNoGreenlight: boolean;
  requiresOperationalOwner: boolean;
  requiresEvidenceBeforeDecision: boolean;
  blocksInventedCitation: boolean;
  keepsRestaurantVoice: boolean;
  warnings: string[];
  summary: string;
};

export type NoraRestaurantRegulatedFinalResponseContract = {
  shouldUse: boolean;
  version: "N.restaurant.9";
  mode: NoraRestaurantRegulatedFinalResponseMode;
  reason: string;
  openingDiscipline: string;
  requiredMoves: string[];
  forbiddenMoves: string[];
  evidenceLine: string;
  escalationLine: string;
  questionDiscipline: string;
  finalCheck: string[];
  audit: NoraRestaurantRegulatedFinalResponseContractAudit;
  promptBlock: string;
};

type BuildNoraRestaurantRegulatedFinalResponseContractArgs = {
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  regulatedAdvisorRouting: NoraRestaurantRegulatedAdvisorRouting;
  regulatedResponsePlaybook: NoraRestaurantRegulatedResponsePlaybook;
  regulatedChainProbe: NoraRestaurantRegulatedChainProbe;
  regulatedChainLiveProbe: NoraRestaurantRegulatedChainLiveProbe;
};

function uniqueCompact(values: string[], maxItems: number): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function pickFirst(values: string[], fallback: string): string {
  return values.find((value) => String(value || "").trim()) || fallback;
}

function resolveMode(args: {
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  regulatedResponsePlaybook: NoraRestaurantRegulatedResponsePlaybook;
  regulatedChainProbe: NoraRestaurantRegulatedChainProbe;
}): NoraRestaurantRegulatedFinalResponseMode {
  const policyMode = args.sourceResponsePolicy.mode;

  if (
    policyMode === "regulated_fail_closed" ||
    args.regulatedChainProbe.chainMode === "regulated_missing_source"
  ) {
    return "regulated_presidio_practical";
  }

  if (
    policyMode === "tenant_procedure_grounding" ||
    args.regulatedResponsePlaybook.mode === "tenant_procedure_check"
  ) {
    return "tenant_procedure_guarded";
  }

  if (policyMode === "source_backed_answer") {
    return "source_backed_practical";
  }

  if (policyMode === "stable_practice_only") {
    return "stable_practice_only";
  }

  return "off";
}

function buildRequiredMoves(args: {
  mode: NoraRestaurantRegulatedFinalResponseMode;
  regulatedAdvisorRouting: NoraRestaurantRegulatedAdvisorRouting;
  regulatedResponsePlaybook: NoraRestaurantRegulatedResponsePlaybook;
}): string[] {
  if (args.mode === "off") return [];

  const advisor = args.regulatedAdvisorRouting;
  const playbook = args.regulatedResponsePlaybook;

  if (args.mode === "source_backed_practical") {
    return uniqueCompact(
      [
        "apri dal punto operativo per il locale",
        "usa solo fonti realmente presenti nel payload",
        "separa fonte citabile, procedura tenant e consiglio pratico",
        "chiudi con la prossima mossa utile del turno",
      ],
      8,
    );
  }

  if (args.mode === "tenant_procedure_guarded") {
    return uniqueCompact(
      [
        "apri dalla procedura o standard del locale",
        "chiarisci che non e normativa se non c'e fonte normativa citabile",
        "indica chi deve confermare se diventa obbligo o rischio",
        "chiudi con evidenza da controllare e prossima mossa",
      ],
      8,
    );
  }

  if (args.mode === "stable_practice_only") {
    return uniqueCompact(
      [
        "parla da mestiere stabile di ristorazione",
        "non presentare il consiglio come procedura ufficiale",
        "atterra la risposta sul ristorante e sul turno",
        "chiudi con una manovra pratica verificabile",
      ],
      8,
    );
  }

  return uniqueCompact(
    [
      "apri dal rischio da mettere in sicurezza adesso",
      pickFirst(playbook.responseMoves, "dire cosa fermare o non promettere"),
      advisor.immediatePresidio[0] || "bloccare il rischio operativo aperto",
      "indica la figura competente da coinvolgere",
      "indica le evidenze da preparare prima di decidere",
      "non dare via libera normativo o sanitario senza fonte/procedura valida",
      "chiudi con una sola prossima mossa concreta",
    ],
    9,
  );
}

function buildForbiddenMoves(args: {
  mode: NoraRestaurantRegulatedFinalResponseMode;
  sourceResponsePolicy: NoraRestaurantSourceResponsePolicy;
  regulatedResponsePlaybook: NoraRestaurantRegulatedResponsePlaybook;
}): string[] {
  if (args.mode === "off") return [];

  return uniqueCompact(
    [
      ...args.sourceResponsePolicy.forbiddenClaims,
      ...args.regulatedResponsePlaybook.forbiddenTone,
      "non usare formule da via libera come 'puoi procedere', 'sei a posto', 'e tutto ok' sui temi regolati senza fonte",
      "non inventare soglie, scadenze, sanzioni, articoli, enti o manuali",
      "non citare ASL, NAS, consulente, DPO o responsabile come fonte se non c'e un documento nel payload",
    ],
    10,
  );
}

function buildFinalCheck(args: {
  mode: NoraRestaurantRegulatedFinalResponseMode;
  regulatedChainProbe: NoraRestaurantRegulatedChainProbe;
  regulatedChainLiveProbe: NoraRestaurantRegulatedChainLiveProbe;
}): string[] {
  if (args.mode === "off") return [];

  return uniqueCompact(
    [
      `chain_mode=${args.regulatedChainProbe.chainMode}`,
      `chain_verdict=${args.regulatedChainProbe.verdict}`,
      `live_probe_verdict=${args.regulatedChainLiveProbe.verdict}`,
      args.mode === "regulated_presidio_practical"
        ? "nessun_via_libera_regolato"
        : "",
      args.mode === "source_backed_practical"
        ? "solo_fonti_payload"
        : "",
      args.mode === "tenant_procedure_guarded"
        ? "procedura_tenant_non_normativa"
        : "",
    ],
    8,
  );
}

function buildAudit(
  contract: Omit<NoraRestaurantRegulatedFinalResponseContract, "audit">,
): NoraRestaurantRegulatedFinalResponseContractAudit {
  const text = [
    contract.openingDiscipline,
    ...contract.requiredMoves,
    ...contract.forbiddenMoves,
    contract.evidenceLine,
    contract.escalationLine,
    contract.questionDiscipline,
  ]
    .join(" ")
    .toLowerCase();
  const regulatedPresidioHasNoGreenlight =
    contract.mode !== "regulated_presidio_practical" ||
    (text.includes("rischio") &&
      text.includes("non dare via libera") &&
      text.includes("fonte"));
  const requiresOperationalOwner =
    contract.mode === "off" ||
    contract.mode === "source_backed_practical" ||
    text.includes("figura competente") ||
    text.includes("responsabile") ||
    text.includes("coinvolgere");
  const requiresEvidenceBeforeDecision =
    contract.mode === "off" ||
    contract.mode === "stable_practice_only" ||
    text.includes("evidenze") ||
    text.includes("registro") ||
    text.includes("fonte");
  const blocksInventedCitation =
    contract.mode === "off" ||
    text.includes("non inventare") ||
    text.includes("solo fonti realmente presenti");
  const keepsRestaurantVoice =
    contract.mode === "off" ||
    (text.includes("locale") &&
      (text.includes("turno") || text.includes("ristorazione")));

  const warnings: string[] = [];
  if (!regulatedPresidioHasNoGreenlight) {
    warnings.push("regulated_presidio_allows_greenlight");
  }
  if (!requiresOperationalOwner) {
    warnings.push("operational_owner_not_required");
  }
  if (!requiresEvidenceBeforeDecision) {
    warnings.push("evidence_before_decision_not_required");
  }
  if (!blocksInventedCitation) {
    warnings.push("invented_citation_not_blocked");
  }
  if (!keepsRestaurantVoice) {
    warnings.push("restaurant_voice_not_enforced");
  }

  const checkedCases = [
    "regulated_presidio_no_greenlight",
    "operational_owner_required",
    "evidence_before_decision_required",
    "invented_citation_blocked",
    "restaurant_voice_enforced",
  ];
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "regulated_final_response_contract_guardrails_pass"
      : `regulated_final_response_contract_guardrails_warning:${warnings.join(",")}`;

  return {
    verdict,
    checkedCases,
    regulatedPresidioHasNoGreenlight,
    requiresOperationalOwner,
    requiresEvidenceBeforeDecision,
    blocksInventedCitation,
    keepsRestaurantVoice,
    warnings,
    summary,
  };
}

function buildPromptBlock(
  contract: Omit<NoraRestaurantRegulatedFinalResponseContract, "audit">,
): string {
  if (!contract.shouldUse) return "";

  return [
    "NORA_RESTAURANT_REGULATED_FINAL_RESPONSE_CONTRACT",
    "- version: N.restaurant.9",
    `- mode: ${contract.mode}`,
    `- reason: ${contract.reason}`,
    "- Scopo: trasformare probe, policy, routing e playbook in una risposta finale viva, prudente e utile per il ristoratore.",
    `APERTURA_DISCIPLINATA: ${contract.openingDiscipline}`,
    contract.requiredMoves.length
      ? ["MOSSE_OBBLIGATORIE:", ...contract.requiredMoves.map((line) => `- ${line}`)].join("\n")
      : "MOSSE_OBBLIGATORIE:\n- none",
    contract.forbiddenMoves.length
      ? ["MOSSE_VIETATE:", ...contract.forbiddenMoves.map((line) => `- ${line}`)].join("\n")
      : "MOSSE_VIETATE:\n- none",
    `EVIDENZE: ${contract.evidenceLine}`,
    `ESCALATION: ${contract.escalationLine}`,
    `DISCIPLINA_DOMANDA: ${contract.questionDiscipline}`,
    contract.finalCheck.length
      ? ["CHECK_FINALE_PRIMA_DI_RISPONDERE:", ...contract.finalCheck.map((line) => `- ${line}`)].join("\n")
      : "CHECK_FINALE_PRIMA_DI_RISPONDERE:\n- none",
  ].join("\n");
}

export function buildNoraRestaurantRegulatedFinalResponseContract(
  args: BuildNoraRestaurantRegulatedFinalResponseContractArgs,
): NoraRestaurantRegulatedFinalResponseContract {
  const mode = resolveMode(args);
  const shouldUse =
    mode !== "off" ||
    args.regulatedChainProbe.shouldUse ||
    args.regulatedChainLiveProbe.verdict === "warning";

  if (!shouldUse) {
    const offContract = {
      shouldUse: false,
      version: "N.restaurant.9" as const,
      mode: "off" as const,
      reason: "no_regulated_final_response_contract_needed",
      openingDiscipline: "",
      requiredMoves: [],
      forbiddenMoves: [],
      evidenceLine: "",
      escalationLine: "",
      questionDiscipline: "",
      finalCheck: [],
      promptBlock: "",
    };

    return {
      ...offContract,
      audit: buildAudit(offContract),
    };
  }

  const requiredMoves = buildRequiredMoves({
    mode,
    regulatedAdvisorRouting: args.regulatedAdvisorRouting,
    regulatedResponsePlaybook: args.regulatedResponsePlaybook,
  });
  const forbiddenMoves = buildForbiddenMoves({
    mode,
    sourceResponsePolicy: args.sourceResponsePolicy,
    regulatedResponsePlaybook: args.regulatedResponsePlaybook,
  });
  const evidenceLine =
    args.regulatedAdvisorRouting.evidenceToPrepare.length > 0
      ? args.regulatedAdvisorRouting.evidenceToPrepare.join("; ")
      : mode === "source_backed_practical"
        ? "fonti citabili presenti nel payload"
        : "procedura tenant, fonte ufficiale o registrazione operativa pertinente";
  const escalationLine =
    args.regulatedAdvisorRouting.escalationLine ||
    (mode === "stable_practice_only"
      ? "Se emerge un obbligo o un rischio regolato, fermati e chiedi fonte/procedura."
      : "Coinvolgi la figura competente prima di promettere regole, soglie o via libera.");
  const openingDiscipline =
    mode === "regulated_presidio_practical"
      ? "Apri dal rischio pratico da mettere in sicurezza adesso, non dalla teoria normativa."
      : mode === "tenant_procedure_guarded"
        ? "Apri dallo standard del locale, chiarendo il confine tra procedura tenant e legge."
        : mode === "source_backed_practical"
          ? "Apri dal punto operativo e appoggia solo alle fonti citabili presenti."
          : "Apri da mestiere stabile e atterra sul turno, senza farlo diventare procedura ufficiale.";
  const questionDiscipline =
    args.sourceResponsePolicy.mustAskForVerification ||
    args.regulatedAdvisorRouting.doNotDecideAlone
      ? "Se manca il dato decisivo, fai una sola domanda concreta o indica una verifica precisa prima di procedere."
      : "Evita domande inutili: dai la prossima mossa pratica se i dati bastano.";
  const finalCheck = buildFinalCheck({
    mode,
    regulatedChainProbe: args.regulatedChainProbe,
    regulatedChainLiveProbe: args.regulatedChainLiveProbe,
  });
  const reason =
    mode === "regulated_presidio_practical"
      ? "regulated_missing_source_needs_final_practical_presidio"
      : mode === "tenant_procedure_guarded"
        ? "tenant_procedure_needs_final_non_normative_contract"
        : mode === "source_backed_practical"
          ? "source_backed_answer_needs_payload_only_contract"
          : "stable_practice_needs_non_citable_final_contract";
  const contractWithoutAudit = {
    shouldUse: true,
    version: "N.restaurant.9" as const,
    mode,
    reason,
    openingDiscipline,
    requiredMoves,
    forbiddenMoves,
    evidenceLine,
    escalationLine,
    questionDiscipline,
    finalCheck,
    promptBlock: "",
  };
  const promptBlock = buildPromptBlock(contractWithoutAudit);
  const contract = {
    ...contractWithoutAudit,
    promptBlock,
  };

  return {
    ...contract,
    audit: buildAudit(contract),
  };
}
