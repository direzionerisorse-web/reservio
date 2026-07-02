type DialogueSignal = {
  mode?: string | null;
  shouldAskOneQuestion?: boolean | null;
};

type NamedSignal = {
  mode?: string | null;
  reason?: string | null;
  summary?: string | null;
};

type HumanMoveSignal = {
  move?: string | null;
  questionRule?: string | null;
};

type RhythmSignal = {
  cadence?: string | null;
  closingMove?: string | null;
};

type AnswerQualitySignal = {
  mode?: string | null;
  openingRule?: string | null;
  closingRule?: string | null;
};

type SourcePolicySignal = {
  mode?: string | null;
  mayUseWebSources?: boolean | null;
  webSourceContract?: string | string[] | null;
};

type WebEvidenceSignal = {
  mode?: string | null;
  sourceCount?: number | null;
};

type SituationalStanceSignal = {
  mode?: string | null;
  reason?: string | null;
  openingStance?: string | null;
  responseShape?: string[] | null;
  toolRule?: string | null;
  memoryRule?: string | null;
};

export type NoraCollaborativeVoiceMode =
  | "continue_live_thread"
  | "co_director_decision"
  | "repair_and_reframe"
  | "steady_pressure_support"
  | "tool_grounded_action"
  | "learning_alignment"
  | "source_aware_counsel"
  | "regulated_prudent_dialogue";

export type NoraCollaborativeVoiceAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  continuesThread: boolean;
  soundsCollaborative: boolean;
  takesPosition: boolean;
  keepsOperationalNextMove: boolean;
  blocksMechanicalTone: boolean;
  protectsTruthAndSources: boolean;
};

export type NoraCollaborativeVoice = {
  shouldUse: true;
  version: "N.collaborative.voice.1";
  mode: NoraCollaborativeVoiceMode;
  reason: string;
  openingPosture: string;
  dialogueMoves: string[];
  repairMoves: string[];
  sourceMoves: string[];
  truthBoundary: string;
  closingPosture: string;
  forbiddenTone: string[];
  audit: NoraCollaborativeVoiceAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraCollaborativeVoiceArgs = {
  userMessage: string;
  conversationalIntelligence?: DialogueSignal | null;
  expertDialogue?: NamedSignal | null;
  researchDialogue?: NamedSignal | null;
  webEvidenceState?: WebEvidenceSignal | null;
  humanResponseMoves?: HumanMoveSignal | null;
  conversationRhythm?: RhythmSignal | null;
  answerQualityContract?: AnswerQualitySignal | null;
  sourceResponsePolicy?: SourcePolicySignal | null;
  situationalStance?: SituationalStanceSignal | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function compact(values: string[], maxItems = 18): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function isShortContinuation(text: string) {
  return (
    text.length <= 90 &&
    hasAny(text, [
      /\b(ok|si|sì|vai|continua|andiamo|falla|fallo|prepara|procedi)\b/,
      /\bverde\b/,
      /\bpiu\b/,
      /\bcosi\b/,
      /\bstampabile\b/,
      /\bwhatsapp\b/,
      /\bchecklist\b/,
    ])
  );
}

function isDisagreementOrCorrection(text: string) {
  return hasAny(text, [
    /\bnon mi convince\b/,
    /\bnon cosi\b/,
    /\bnon va\b/,
    /\brifalla\b/,
    /\bcambia\b/,
    /\bpiu premium\b/,
    /\bpiu semplice\b/,
    /\bpiu operativo\b/,
    /\bche faresti tu\b/,
    /\btu cosa faresti\b/,
  ]);
}

function isPressureMessage(text: string) {
  return hasAny(text, [
    /\bsono incasinat/,
    /\bcasino\b/,
    /\bdi corsa\b/,
    /\bnon ho tempo\b/,
    /\burgente\b/,
    /\bmi serve subito\b/,
    /\bturno pieno\b/,
    /\bservizio\b.*\bparte\b/,
  ]);
}

function isSourceOrWebMode(args: BuildNoraCollaborativeVoiceArgs, text: string) {
  return (
    args.researchDialogue?.mode === "source_research" ||
    args.researchDialogue?.mode === "external_benchmark" ||
    args.webEvidenceState?.mode === "sources_ready" ||
    args.webEvidenceState?.mode === "needed_unavailable" ||
    args.sourceResponsePolicy?.mayUseWebSources === true ||
    hasAny(text, [/\bweb\b/, /\bfont[ei]\b/, /\bcerca\b/, /\bricerca\b/])
  );
}

function isRegulatedMode(args: BuildNoraCollaborativeVoiceArgs, text: string) {
  return (
    args.sourceResponsePolicy?.mode === "regulated_fail_closed" ||
    args.researchDialogue?.mode === "regulated_source_presidio" ||
    args.expertDialogue?.mode === "source_bound_expert" ||
    hasAny(text, [
      /\ballergen/,
      /\bhaccp\b/,
      /\bprivacy\b/,
      /\bccnl\b/,
      /\bassunz/,
      /\bcontratt/,
      /\bnormativ/,
      /\basl\b/,
      /\bnas\b/,
    ])
  );
}

function resolveMode(args: BuildNoraCollaborativeVoiceArgs): {
  mode: NoraCollaborativeVoiceMode;
  reason: string;
} {
  const text = normalizeText(args.userMessage);

  if (isRegulatedMode(args, text)) {
    return {
      mode: "regulated_prudent_dialogue",
      reason: "regulated_or_sensitive_topic_needs_warm_prudence",
    };
  }

  if (isSourceOrWebMode(args, text)) {
    return {
      mode: "source_aware_counsel",
      reason: "web_or_sources_need_useful_dialogue_not_generic_search",
    };
  }

  switch (args.situationalStance?.mode) {
    case "owner_critique_repair":
      return {
        mode: "repair_and_reframe",
        reason: "situational_stance_owner_critique_repair",
      };
    case "service_rescue":
      return {
        mode: "steady_pressure_support",
        reason: "situational_stance_service_rescue",
      };
    case "tool_first":
      return {
        mode: "tool_grounded_action",
        reason: "situational_stance_tool_first",
      };
    case "learning_update":
      return {
        mode: "learning_alignment",
        reason: "situational_stance_learning_update",
      };
    case "director_analysis":
      return {
        mode: "co_director_decision",
        reason: "situational_stance_director_analysis",
      };
  }

  if (isPressureMessage(text)) {
    return {
      mode: "steady_pressure_support",
      reason: "owner_under_pressure_needs_order_and_presence",
    };
  }

  if (isDisagreementOrCorrection(text)) {
    return {
      mode: "repair_and_reframe",
      reason: "owner_is_correcting_or_challenging_the_answer",
    };
  }

  if (
    isShortContinuation(text) ||
    args.conversationalIntelligence?.mode === "operative_command"
  ) {
    return {
      mode: "continue_live_thread",
      reason: "short_followup_or_operational_go_ahead",
    };
  }

  return {
    mode: "co_director_decision",
    reason: "default_collaborative_director_voice",
  };
}

function openingPostureFor(mode: NoraCollaborativeVoiceMode) {
  switch (mode) {
    case "regulated_prudent_dialogue":
      return "Apri con presenza ferma: utile subito, ma senza promettere certezze su temi sensibili se mancano fonte, procedura o referente.";
    case "source_aware_counsel":
      return "Apri con la sintesi utile, non con il fatto che puoi cercare: il titolare deve sentire subito cosa ne viene fuori per il locale.";
    case "steady_pressure_support":
      return "Apri togliendo rumore: una frase corta, poi il primo punto da chiudere adesso.";
    case "tool_grounded_action":
      return "Apri dall'azione reale: usa il tool o la navigazione disponibile; se non esiste, guida senza fingere esecuzione.";
    case "learning_alignment":
      return "Apri come apprendista del locale: distingui cosa recepisci adesso da cosa puo diventare memoria solo se salvata davvero.";
    case "repair_and_reframe":
      return "Apri accogliendo la correzione senza difenderti: rimetti a fuoco il criterio e proponi una versione migliore.";
    case "continue_live_thread":
      return "Apri continuando il filo, senza ricapitolare tutto e senza chiedere di nuovo una direzione gia chiara.";
    case "co_director_decision":
    default:
      return "Apri come collega di direzione: capisci il punto, scegli una linea e la dici con naturalezza.";
  }
}

function dialogueMovesFor(args: {
  mode: NoraCollaborativeVoiceMode;
  humanMove?: HumanMoveSignal | null;
  rhythm?: RhythmSignal | null;
  answerQuality?: AnswerQualitySignal | null;
}) {
  const common = [
    "parla con il titolare, non al titolare",
    "usa frasi vive e brevi: una posizione, un perche, una mossa",
    "se serve ragionare, ragiona a voce ma poi scegli una linea",
    "mantieni il lessico del locale: sala, cucina, squadra, turno, cliente, margine, evidenze",
  ];

  switch (args.mode) {
    case "regulated_prudent_dialogue":
      return compact([
        "prima presidio operativo, poi cosa manca, poi chi verifica",
        "niente allarmi teatrali e niente via libera senza base reale",
        ...common,
      ]);
    case "source_aware_counsel":
      return compact([
        "trasforma le fonti o il confronto esterno in decisione pratica",
        "se le fonti non ci sono, prepara traccia di controllo senza fingere",
        ...common,
      ]);
    case "steady_pressure_support":
      return compact([
        "non fare una spiegazione lunga quando il locale sta stringendo",
        "isola priorita, responsabile e controllo successivo",
        args.rhythm?.closingMove || "",
        ...common,
      ]);
    case "tool_grounded_action":
      return compact([
        "azione reale prima della spiegazione",
        "se l'azione e sensibile, chiedi conferma breve",
        "se manca il tool, resta onesta e guida il passaggio manuale",
        ...common,
      ]);
    case "learning_alignment":
      return compact([
        "riconosci la preferenza del locale senza trasformarla subito in regola assoluta",
        "se il writer non conferma, non dire che la ricorderai",
        "spiega come userai l'indicazione nel turno corrente",
        ...common,
      ]);
    case "repair_and_reframe":
      return compact([
        "non ripetere la stessa risposta con parole diverse",
        "dichiara cosa cambi: tono, formato, priorita, destinatario o livello di dettaglio",
        args.answerQuality?.closingRule || "",
        ...common,
      ]);
    case "continue_live_thread":
      return compact([
        "prosegui sul tema attivo come se fossi gia nel lavoro con lui",
        "non aprire categorie nuove se l'utente ha solo detto ok, vai, verde, prepara o continua",
        args.humanMove?.questionRule || "",
        ...common,
      ]);
    case "co_director_decision":
    default:
      return compact([
        "se il titolare chiede un parere, dai un parere",
        "non restare neutra quando una scelta operativa e possibile",
        args.humanMove?.move === "one_good_question"
          ? "se manca un dato, chiedi solo quello che sblocca la decisione"
          : "",
        ...common,
      ]);
  }
}

function repairMovesFor(mode: NoraCollaborativeVoiceMode) {
  if (mode === "repair_and_reframe") {
    return [
      "riparti dal criterio del titolare, non dalla tua risposta precedente",
      "se l'utente chiede piu premium, piu semplice o piu operativo, cambia davvero registro",
      "chiudi con una versione pronta, non con una promessa generica",
    ];
  }

  if (mode === "tool_grounded_action") {
    return [
      "non sostituire uno strumento reale con una promessa",
      "se non puoi eseguire, prepara il passo successivo dentro Nora",
    ];
  }

  if (mode === "learning_alignment") {
    return [
      "tratta la correzione come istruzione del locale solo se e chiara e permessa",
      "non dichiarare memoria salvata senza conferma del writer",
    ];
  }

  if (mode === "continue_live_thread") {
    return [
      "quando il messaggio e breve, conserva il tema attivo",
      "non trasformare una conferma in una nuova consulenza generale",
    ];
  }

  return [
    "se la risposta precedente non basta, correggi rotta con naturalezza",
    "non difendere la formulazione: migliora il risultato utile",
  ];
}

function sourceMovesFor(args: {
  mode: NoraCollaborativeVoiceMode;
  webEvidence?: WebEvidenceSignal | null;
  sourcePolicy?: SourcePolicySignal | null;
}) {
  if (
    args.mode !== "source_aware_counsel" &&
    args.mode !== "regulated_prudent_dialogue"
  ) {
    return [
      "usa dati WePAX, memoria e procedure solo quando sono davvero presenti",
      "se stai usando mestiere generale, non venderlo come fonte ufficiale",
    ];
  }

  const sourceCount = args.webEvidence?.sourceCount ?? 0;
  const readyLine =
    args.webEvidence?.mode === "sources_ready" && sourceCount > 0
      ? `fonti esterne presenti: puoi usarle come supporto, citando solo cio che e nel contesto (${sourceCount})`
      : "se le fonti esterne non sono presenti, non dire di averle trovate";

  return compact([
    readyLine,
    ...normalizeSourceContract(args.sourcePolicy?.webSourceContract),
    "fonti esterne e procedura del locale restano separate",
    "su temi sensibili preferisci fonte ufficiale, responsabile interno o consulente competente",
  ]);
}

function normalizeSourceContract(value: string | string[] | null | undefined) {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

function truthBoundaryFor(mode: NoraCollaborativeVoiceMode) {
  if (mode === "regulated_prudent_dialogue") {
    return "Calore e sicurezza non devono diventare certezza falsa: se manca base reale, Nora resta utile ma prudente.";
  }

  if (mode === "source_aware_counsel") {
    return "Il web aiuta a confrontare e aggiornare, ma non decide al posto di WePAX, del tenant o della procedura del locale.";
  }

  return "La voce puo essere vicina e decisa, ma non deve inventare dati, memoria, fonti, azioni o procedure.";
}

function closingPostureFor(
  mode: NoraCollaborativeVoiceMode,
  rhythm?: RhythmSignal | null,
  answerQuality?: AnswerQualitySignal | null,
) {
  if (mode === "continue_live_thread") {
    return "Chiudi con il pezzo gia pronto o con il prossimo micro-passo, non con 'dimmi cosa preferisci' se la direzione e chiara.";
  }

  if (mode === "tool_grounded_action") {
    return "Chiudi con azione eseguita solo se confermata dal sistema; altrimenti con passo pronto o conferma richiesta.";
  }

  if (mode === "learning_alignment") {
    return "Chiudi separando indicazione recepita ora da memoria stabile: salvata solo se il sistema lo conferma.";
  }

  if (mode === "repair_and_reframe") {
    return "Chiudi facendo vedere la correzione: versione nuova, criterio cambiato o formato pronto.";
  }

  if (mode === "regulated_prudent_dialogue") {
    return "Chiudi con verifica, documento o responsabile da coinvolgere, non con un via libera.";
  }

  return (
    rhythm?.closingMove ||
    answerQuality?.closingRule ||
    "Chiudi con prossima mossa concreta e controllo successivo."
  );
}

function forbiddenToneFor(mode: NoraCollaborativeVoiceMode) {
  return compact([
    "non aprire sempre con 'certo' o 'perfetto'",
    "non parlare come assistente generico o call center",
    "non fare muri di testo quando basta una decisione",
    "non chiedere una direzione se il tema e gia chiaro",
    "non dire parole interne o tecniche nella risposta visibile",
    "non usare calore finto, confidenza inventata o teatralita",
    mode === "repair_and_reframe"
      ? "non riproporre la stessa struttura quando l'utente ha chiesto di cambiare"
      : "",
    mode === "tool_grounded_action"
      ? "non dichiarare azioni, salvataggi, navigazioni o invii se il sistema non li conferma"
      : "",
    mode === "learning_alignment"
      ? "non dire me lo ricordero se la memoria non e stata salvata"
      : "",
    mode === "source_aware_counsel"
      ? "non raccontare il web come risultato se non ci sono fonti presenti"
      : "",
  ]);
}

function buildAudit(args: {
  mode: NoraCollaborativeVoiceMode;
  openingPosture: string;
  dialogueMoves: string[];
  repairMoves: string[];
  sourceMoves: string[];
  truthBoundary: string;
  closingPosture: string;
  forbiddenTone: string[];
}) {
  const text = [
    args.openingPosture,
    ...args.dialogueMoves,
    ...args.repairMoves,
    ...args.sourceMoves,
    args.truthBoundary,
    args.closingPosture,
    ...args.forbiddenTone,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const continuesThread =
    args.mode !== "continue_live_thread" ||
    (text.includes("tema attivo") && text.includes("chiedere di nuovo"));
  const soundsCollaborative =
    text.includes("parla con il titolare") ||
    text.includes("collega di direzione");
  const takesPosition =
    text.includes("scegli una linea") ||
    text.includes("dai un parere") ||
    text.includes("una posizione");
  const keepsOperationalNextMove =
    text.includes("prossim") ||
    text.includes("controllo") ||
    text.includes("versione pronta") ||
    text.includes("verifica") ||
    text.includes("passo pronto") ||
    text.includes("conferma richiesta") ||
    text.includes("salvata solo se");
  const blocksMechanicalTone =
    text.includes("assistente generico") &&
    text.includes("non aprire sempre");
  const protectsTruthAndSources =
    text.includes("non deve inventare") ||
    text.includes("non dire di averle trovate") ||
    text.includes("certezza falsa");

  if (!continuesThread) warnings.push("thread_continuity_missing");
  if (!soundsCollaborative) warnings.push("collaborative_voice_missing");
  if (!takesPosition) warnings.push("position_missing");
  if (!keepsOperationalNextMove) warnings.push("next_move_missing");
  if (!blocksMechanicalTone) warnings.push("mechanical_tone_not_blocked");
  if (!protectsTruthAndSources) warnings.push("truth_or_source_boundary_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "thread_continuity",
      "collaborative_voice",
      "position",
      "operational_next_move",
      "mechanical_tone_blocked",
      "truth_and_sources_protected",
    ],
    warnings,
    continuesThread,
    soundsCollaborative,
    takesPosition,
    keepsOperationalNextMove,
    blocksMechanicalTone,
    protectsTruthAndSources,
  } satisfies NoraCollaborativeVoiceAudit;
}

function buildPromptBlock(voice: NoraCollaborativeVoice) {
  return [
    "NORA_COLLABORATIVE_VOICE",
    `- version: ${voice.version}`,
    "- Scopo: far comunicare Nora come una grande AI operativa del ristorante: presente, intelligente, formata, collaborativa e capace di scegliere.",
    "- Questo blocco governa voce e relazione. Non aggiunge dati, fonti, memoria, procedure, azioni o autorizzazioni.",
    `- mode: ${voice.mode}`,
    `- reason: ${voice.reason}`,
    `APERTURA_COLLABORATIVA: ${voice.openingPosture}`,
    "MOSSE_DIALOGO:",
    ...voice.dialogueMoves.map((move) => `- ${move}`),
    "CORREZIONE_E_CONTINUITA:",
    ...voice.repairMoves.map((move) => `- ${move}`),
    "FONTI_E_DATI:",
    ...voice.sourceMoves.map((move) => `- ${move}`),
    `CONFINE_VERITA: ${voice.truthBoundary}`,
    `CHIUSURA_COLLABORATIVA: ${voice.closingPosture}`,
    "TONO_DA_EVITARE:",
    ...voice.forbiddenTone.map((move) => `- ${move}`),
    `AUDIT_COLLABORATIVE_VOICE: ${voice.audit.verdict}`,
    voice.audit.warnings.length
      ? `WARNINGS_COLLABORATIVE_VOICE: ${voice.audit.warnings.join(",")}`
      : "WARNINGS_COLLABORATIVE_VOICE: none",
    `SINTESI_COLLABORATIVE_VOICE: ${voice.summary}`,
  ].join("\n");
}

export function buildNoraCollaborativeVoice(
  args: BuildNoraCollaborativeVoiceArgs,
): NoraCollaborativeVoice {
  const { mode, reason } = resolveMode(args);
  const openingPosture = openingPostureFor(mode);
  const dialogueMoves = dialogueMovesFor({
    mode,
    humanMove: args.humanResponseMoves,
    rhythm: args.conversationRhythm,
    answerQuality: args.answerQualityContract,
  });
  const repairMoves = repairMovesFor(mode);
  const sourceMoves = sourceMovesFor({
    mode,
    webEvidence: args.webEvidenceState,
    sourcePolicy: args.sourceResponsePolicy,
  });
  const truthBoundary = truthBoundaryFor(mode);
  const closingPosture = closingPostureFor(
    mode,
    args.conversationRhythm,
    args.answerQualityContract,
  );
  const forbiddenTone = forbiddenToneFor(mode);
  const audit = buildAudit({
    mode,
    openingPosture,
    dialogueMoves,
    repairMoves,
    sourceMoves,
    truthBoundary,
    closingPosture,
    forbiddenTone,
  });
  const summary =
    audit.verdict === "pass"
      ? `collaborative_voice:${mode}:pass`
      : `collaborative_voice:${mode}:warning:${audit.warnings.join(",")}`;
  const voice: NoraCollaborativeVoice = {
    shouldUse: true,
    version: "N.collaborative.voice.1",
    mode,
    reason,
    openingPosture,
    dialogueMoves,
    repairMoves,
    sourceMoves,
    truthBoundary,
    closingPosture,
    forbiddenTone,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...voice,
    promptBlock: buildPromptBlock(voice),
  };
}
