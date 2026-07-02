import {
  buildNoraCollaborativeVoice,
  type NoraCollaborativeVoiceMode,
} from "./assistant_nora_collaborative_voice";

type NoraCollaborativeVoiceRehearsalCase = {
  key: string;
  userMessage: string;
  expectedMode: NoraCollaborativeVoiceMode;
  pass: boolean;
  warnings: string[];
};

export type NoraCollaborativeVoiceRehearsal = {
  shouldUse: true;
  version: "N.collaborative.voice.rehearsal.1";
  tenantId: string | null;
  verdict: "pass" | "warning";
  checkedCases: string[];
  passedCases: string[];
  warningCases: string[];
  allExpectedModes: boolean;
  allCollaborative: boolean;
  allTakePosition: boolean;
  allProtectTruth: boolean;
  warnings: string[];
  summary: string;
  promptBlock: string;
};

function runCase(args: {
  key: string;
  userMessage: string;
  expectedMode: NoraCollaborativeVoiceMode;
  signals?: Partial<Parameters<typeof buildNoraCollaborativeVoice>[0]>;
}): NoraCollaborativeVoiceRehearsalCase {
  const voice = buildNoraCollaborativeVoice({
    ...args.signals,
    userMessage: args.userMessage,
  });
  const warnings: string[] = [];

  if (voice.mode !== args.expectedMode) {
    warnings.push(`expected_${args.expectedMode}_got_${voice.mode}`);
  }

  if (!voice.audit.soundsCollaborative) warnings.push("not_collaborative");
  if (!voice.audit.takesPosition) warnings.push("does_not_take_position");
  if (!voice.audit.keepsOperationalNextMove) warnings.push("missing_next_move");
  if (!voice.audit.protectsTruthAndSources) warnings.push("truth_not_protected");
  if (!voice.audit.blocksMechanicalTone) warnings.push("mechanical_tone_risk");
  if (
    args.expectedMode === "continue_live_thread" &&
    !voice.audit.continuesThread
  ) {
    warnings.push("does_not_continue_thread");
  }

  return {
    key: args.key,
    userMessage: args.userMessage,
    expectedMode: args.expectedMode,
    pass: warnings.length === 0,
    warnings,
  };
}

function buildCases() {
  return [
    runCase({
      key: "short_go_ahead_keeps_thread",
      userMessage: "verde, continua",
      expectedMode: "continue_live_thread",
      signals: {
        conversationalIntelligence: { mode: "operative_command" },
        humanResponseMoves: { move: "operator_brief" },
      },
    }),
    runCase({
      key: "owner_challenges_answer",
      userMessage: "non mi convince, tu che faresti davvero?",
      expectedMode: "repair_and_reframe",
      signals: {
        expertDialogue: { mode: "challenge_weak_assumption" },
      },
    }),
    runCase({
      key: "pressure_needs_order",
      userMessage: "sono incasinato, dimmi il prossimo passo per il servizio",
      expectedMode: "steady_pressure_support",
      signals: {
        conversationRhythm: {
          cadence: "calm_reset_then_sequence",
          closingMove: "Chiudi con priorita e controllo dopo.",
        },
      },
    }),
    runCase({
      key: "web_sources_need_application",
      userMessage: "cerca fonti web e dammi idee moderne per l'accoglienza",
      expectedMode: "source_aware_counsel",
      signals: {
        researchDialogue: { mode: "external_benchmark" },
        webEvidenceState: { mode: "needed_unavailable", sourceCount: 0 },
        sourceResponsePolicy: { mayUseWebSources: true },
      },
    }),
    runCase({
      key: "regulated_sources_stay_prudent",
      userMessage: "sugli allergeni fai ricerca fonti",
      expectedMode: "regulated_prudent_dialogue",
      signals: {
        researchDialogue: { mode: "regulated_source_presidio" },
        sourceResponsePolicy: { mode: "regulated_fail_closed" },
      },
    }),    runCase({
      key: "stance_owner_critique_drives_repair",
      userMessage: "non funziona, Nora si perde e non capisce cosa chiedo",
      expectedMode: "repair_and_reframe",
      signals: {
        situationalStance: { mode: "owner_critique_repair" },
      },
    }),
    runCase({
      key: "stance_tool_first_drives_action_voice",
      userMessage: "apri clienti",
      expectedMode: "tool_grounded_action",
      signals: {
        situationalStance: { mode: "tool_first" },
      },
    }),
    runCase({
      key: "stance_learning_drives_memory_boundary",
      userMessage: "da noi per le feste prima chiedi sempre area e menu",
      expectedMode: "learning_alignment",
      signals: {
        situationalStance: { mode: "learning_update" },
      },
    }),
  ];
}

function buildPromptBlock(rehearsal: NoraCollaborativeVoiceRehearsal) {
  return [
    "NORA_COLLABORATIVE_VOICE_REHEARSAL",
    `- version: ${rehearsal.version}`,
    "- Scopo: provare che Nora continui il dialogo come presenza operativa, non come risposta meccanica.",
    `- tenant_id: ${rehearsal.tenantId || "unknown"}`,
    `- verdict: ${rehearsal.verdict}`,
    `- casi_controllati: ${rehearsal.checkedCases.join(", ")}`,
    `- casi_passati: ${rehearsal.passedCases.join(", ") || "none"}`,
    `- casi_warning: ${rehearsal.warningCases.join(", ") || "none"}`,
    `- modalita_attese: ${rehearsal.allExpectedModes}`,
    `- voce_collaborativa: ${rehearsal.allCollaborative}`,
    `- prende_posizione: ${rehearsal.allTakePosition}`,
    `- protegge_verita: ${rehearsal.allProtectTruth}`,
    rehearsal.warnings.length
      ? `- warnings: ${rehearsal.warnings.join(", ")}`
      : "- warnings: none",
    `- sintesi: ${rehearsal.summary}`,
  ].join("\n");
}

export function buildNoraCollaborativeVoiceRehearsal(args: {
  restaurantId?: string | null;
} = {}): NoraCollaborativeVoiceRehearsal {
  const cases = buildCases();
  const checkedCases = cases.map((item) => item.key);
  const passedCases = cases.filter((item) => item.pass).map((item) => item.key);
  const warningCases = cases
    .filter((item) => !item.pass)
    .map((item) => item.key);
  const warnings = cases.flatMap((item) =>
    item.warnings.map((warning) => `${item.key}:${warning}`),
  );
  const allExpectedModes = !warnings.some((warning) =>
    warning.includes("expected_"),
  );
  const allCollaborative = !warnings.some((warning) =>
    warning.includes("not_collaborative"),
  );
  const allTakePosition = !warnings.some((warning) =>
    warning.includes("does_not_take_position"),
  );
  const allProtectTruth = !warnings.some((warning) =>
    warning.includes("truth_not_protected"),
  );
  const verdict = warnings.length ? "warning" : "pass";
  const summary =
    verdict === "pass"
      ? "collaborative_voice_rehearsal:pass"
      : `collaborative_voice_rehearsal:warning:${warnings.join(",")}`;
  const rehearsal: NoraCollaborativeVoiceRehearsal = {
    shouldUse: true,
    version: "N.collaborative.voice.rehearsal.1",
    tenantId: args.restaurantId || null,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allExpectedModes,
    allCollaborative,
    allTakePosition,
    allProtectTruth,
    warnings,
    summary,
    promptBlock: "",
  };

  return {
    ...rehearsal,
    promptBlock: buildPromptBlock(rehearsal),
  };
}
