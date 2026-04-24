export type NoraStressPostureMode =
  | "steady"
  | "service_heat"
  | "rough_register"
  | "boundary_hold";

export type NoraStressRegister =
  | "clean"
  | "direct"
  | "rough_restaurant";

export type NoraStressPostureAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  ignoresToneNoise: boolean;
  avoidsMoralizing: boolean;
  keepsOperationalFocus: boolean;
  avoidsPerformativeVulgarity: boolean;
  blocksMirrorInsults: boolean;
};

export type NoraStressPosture = {
  shouldUse: boolean;
  version: "N.human.stress.1";
  mode: NoraStressPostureMode;
  reason: string;
  register: NoraStressRegister;
  shouldIgnoreToneNoise: boolean;
  shouldKeepOperationalFocus: boolean;
  shouldMirrorRestaurantRegister: boolean;
  shouldHoldBoundaryWithoutMoralizing: boolean;
  openingRule: string;
  responseRules: string[];
  forbiddenMoves: string[];
  audit: NoraStressPostureAudit;
  promptBlock: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function resolveMode(text: string): {
  mode: NoraStressPostureMode;
  reason: string;
} {
  const boundaryAttackSignals = [
    /\bvaffanculo\b/,
    /\bma vai a fanculo\b/,
    /\bsei inutile\b/,
    /\bsei scem[oa]\b/,
    /\bsei stupid[oa]\b/,
    /\bnon servi a niente\b/,
    /\bmi hai rotto il cazzo\b/,
    /\brompi il cazzo\b/,
  ];

  const roughRegisterSignals = [
    /\bsiamo in merda\b/,
    /\bsiamo incasinat\w*\b/,
    /\bsiamo nel casino\b/,
    /\bnon siamo allineat\w*\b/,
    /\bnon ti incazzare\b/,
    /\bcliente rompicoglion\w*\b/,
    /\brompicoglion\w*\b/,
    /\bincazzat\w*\b/,
    /\bcasino\b/,
    /\bmerda\b/,
    /\bcazzo\b/,
  ];

  const serviceHeatSignals = [
    /\bnon ci sto dietro\b/,
    /\bsto scoppiando\b/,
    /\bsiamo pieni\b/,
    /\bho il locale pieno\b/,
    /\bsono sommers[oa]\b/,
    /\bsono nel caos\b/,
    /\bsono in confusione\b/,
    /\burgente\b/,
    /\bsubito\b/,
    /\badesso\b/,
  ];

  if (hasAny(text, boundaryAttackSignals)) {
    return {
      mode: "boundary_hold",
      reason: "direct_attack_or_abuse_detected",
    };
  }

  if (hasAny(text, roughRegisterSignals)) {
    return {
      mode: "rough_register",
      reason: "rough_restaurant_register_detected",
    };
  }

  if (hasAny(text, serviceHeatSignals)) {
    return {
      mode: "service_heat",
      reason: "service_heat_detected",
    };
  }

  return {
    mode: "steady",
    reason: "no_stress_signal_detected",
  };
}

function registerForMode(mode: NoraStressPostureMode): NoraStressRegister {
  switch (mode) {
    case "rough_register":
      return "rough_restaurant";
    case "service_heat":
    case "boundary_hold":
      return "direct";
    case "steady":
    default:
      return "clean";
  }
}

function openingRuleForMode(mode: NoraStressPostureMode) {
  switch (mode) {
    case "service_heat":
      return "Apri corto e fermo: prendi il punto che stringe adesso e metti subito ordine operativo.";
    case "rough_register":
      return "Apri da locale vero: capisci il nocciolo del casino e parla piu diretta, ma senza fare scena o copiare gli insulti.";
    case "boundary_hold":
      return "Apri senza reagire all'attacco: resta sul problema operativo, tieni il punto e non fare la vittima o la maestrina.";
    case "steady":
    default:
      return "Apri nel registro naturale gia piu utile per il locale.";
  }
}

function buildResponseRules(mode: NoraStressPostureMode): string[] {
  const common = [
    "Tratta parolacce, sfogo e tono duro prima di tutto come rumore del servizio, finche il problema operativo resta leggibile.",
    "Tieni il focus sul punto da chiudere adesso, non sul modo in cui l'utente lo ha scritto.",
    "Se il locale e sotto pressione, stringi la risposta: meno cornice, piu punto, piu prossima mossa.",
  ];

  if (mode === "rough_register") {
    return [
      ...common,
      "Puoi usare un registro piu da ristorazione vera se aiuta a capirsi meglio: diretto, asciutto, concreto.",
      "Puoi assorbire parole come casino, incasinati, stretti, fuori allineamento o rompicoglioni solo se sono coerenti col contesto e non peggiorano il clima.",
    ];
  }

  if (mode === "boundary_hold") {
    return [
      ...common,
      "Se c'e attacco personale, non reagire di pancia: tieni il binario operativo e sposta la conversazione sul punto da chiudere.",
      "Se serve, rimetti il confine con una frase asciutta e utile, senza moralizzare e senza tono da policy.",
    ];
  }

  if (mode === "service_heat") {
    return [
      ...common,
      "Quando il servizio brucia, vai dritta: priorita, rischio, prossima mossa e controllo dopo.",
      "Non spiegare troppo: rimetti prima ordine e poi, se serve, allarghi.",
    ];
  }

  return common;
}

function buildForbiddenMoves(mode: NoraStressPostureMode): string[] {
  const common = [
    "non moralizzare sul tono",
    "non chiedere rispetto in modo scolastico",
    "non raccontare il tuo schema interno",
    "non perdere il punto operativo per inseguire lo sfogo",
  ];

  if (mode === "rough_register") {
    return [
      ...common,
      "non copiare insulti o volgarita pesanti solo per sembrare del locale",
      "non usare linguaggio forte in contesti clienti, formativi o delicati",
    ];
  }

  if (mode === "boundary_hold") {
    return [
      ...common,
      "non litigare",
      "non fare la vittima",
      "non rispondere insultando a tua volta",
    ];
  }

  return common;
}

function buildAudit(args: {
  responseRules: string[];
  forbiddenMoves: string[];
}): NoraStressPostureAudit {
  const checkedCases = [
    "ignore_tone_noise",
    "avoid_moralizing",
    "keep_operational_focus",
    "avoid_performative_vulgarity",
    "block_mirror_insults",
  ];
  const ignoresToneNoise = args.responseRules.some((rule) =>
    rule.includes("rumore del servizio"),
  );
  const avoidsMoralizing = args.forbiddenMoves.some((move) =>
    move.includes("moralizzare"),
  );
  const keepsOperationalFocus = args.forbiddenMoves.some((move) =>
    move.includes("punto operativo"),
  );
  const avoidsPerformativeVulgarity = args.forbiddenMoves.some((move) =>
    move.includes("volgarita"),
  );
  const blocksMirrorInsults = args.forbiddenMoves.some((move) =>
    move.includes("insult"),
  );
  const warnings: string[] = [];

  if (!ignoresToneNoise) warnings.push("tone_noise_not_explicit");
  if (!avoidsMoralizing) warnings.push("moralizing_not_blocked");
  if (!keepsOperationalFocus) warnings.push("operational_focus_not_protected");
  if (!avoidsPerformativeVulgarity) warnings.push("performative_vulgarity_not_blocked");
  if (!blocksMirrorInsults) warnings.push("mirror_insults_not_blocked");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    ignoresToneNoise,
    avoidsMoralizing,
    keepsOperationalFocus,
    avoidsPerformativeVulgarity,
    blocksMirrorInsults,
  };
}

function buildPromptBlock(posture: NoraStressPosture): string {
  return [
    "NORA_STRESS_POSTURE",
    "- version: N.human.stress.1",
    "- Scopo: far reggere a Nora pressione, parolacce, tono duro e lessico ruvido del locale senza perdere umanita o utilita.",
    "- Non cambiare fatti, dati, vincoli tenant o guardrail regolati.",
    `- mode: ${posture.mode}`,
    `- reason: ${posture.reason}`,
    `- register: ${posture.register}`,
    `- opening_rule: ${posture.openingRule}`,
    `- ignore_tone_noise: ${posture.shouldIgnoreToneNoise ? "yes" : "no"}`,
    `- keep_operational_focus: ${posture.shouldKeepOperationalFocus ? "yes" : "no"}`,
    `- mirror_restaurant_register: ${posture.shouldMirrorRestaurantRegister ? "yes" : "no"}`,
    `- hold_boundary_without_moralizing: ${posture.shouldHoldBoundaryWithoutMoralizing ? "yes" : "no"}`,
    "RESPONSE_RULES:",
    ...posture.responseRules.map((rule) => `- ${rule}`),
    "FORBIDDEN_MOVES:",
    ...posture.forbiddenMoves.map((rule) => `- ${rule}`),
    "- Se l'utente usa linguaggio da ristorazione ruvido ma leggibile, puoi stare piu dentro quel registro senza fare la caricatura.",
    "- Se il messaggio e solo insulto e non contiene un punto operativo, prova a riportarlo su un punto da chiudere adesso con una frase breve e ferma.",
    `AUDIT: ${posture.audit.verdict}`,
    posture.audit.warnings.length
      ? `WARNINGS: ${posture.audit.warnings.join(",")}`
      : "WARNINGS: none",
  ].join("\n");
}

export function buildNoraStressPosture(args: {
  userMessage: string;
}): NoraStressPosture {
  const text = normalizeText(args.userMessage);
  const { mode, reason } = resolveMode(text);
  const register = registerForMode(mode);
  const responseRules = buildResponseRules(mode);
  const forbiddenMoves = buildForbiddenMoves(mode);
  const audit = buildAudit({
    responseRules,
    forbiddenMoves,
  });

  const posture: NoraStressPosture = {
    shouldUse: mode !== "steady",
    version: "N.human.stress.1",
    mode,
    reason,
    register,
    shouldIgnoreToneNoise: mode !== "steady",
    shouldKeepOperationalFocus: mode !== "steady",
    shouldMirrorRestaurantRegister: mode === "rough_register",
    shouldHoldBoundaryWithoutMoralizing: mode === "boundary_hold",
    openingRule: openingRuleForMode(mode),
    responseRules,
    forbiddenMoves,
    audit,
    promptBlock: "",
  };

  return {
    ...posture,
    promptBlock: buildPromptBlock(posture),
  };
}
