export type NoraProviderStyleLearningCandidate = {
  shouldUse: boolean;
  shouldPersist: boolean;
  reason: string;
  provider: string | null;
  model: string | null;
  styleSignature: string | null;
  title: string | null;
  summary: string | null;
  details: string | null;
  traits: string[];
  blockedRegulated: boolean;
  promptBlock: string;
};

function compactText(value: unknown, max = 900) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 2200)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:;.,!?-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function uniq(values: string[]) {
  return Array.from(new Set(values.map((value) => compactText(value, 180)).filter(Boolean)));
}

function hasAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(normalizeText(term)));
}

function isRegulatedOrNumericLearningBlocked(text: string) {
  return hasAny(text, [
    "ccnl",
    "contratto",
    "busta paga",
    "privacy",
    "gdpr",
    "haccp",
    "allergene",
    "allergeni",
    "intolleranza",
    "food cost",
    "margine",
    "prezzo",
    "iva",
    "fiscale",
    "pagamento",
  ]);
}

function detectTraits(args: {
  userMessage: string;
  modelAnswer: string;
  finalAnswer: string;
}) {
  const answer = normalizeText(args.finalAnswer || args.modelAnswer);
  const original = String(args.finalAnswer || args.modelAnswer || "");
  const traits: string[] = [];

  if (!answer || answer.length < 80) return traits;

  const lineCount = original.split(/\n+/).map((line) => line.trim()).filter(Boolean).length;
  if (lineCount >= 3) {
    traits.push("usa blocchi brevi e separati quando deve guidare un lavoro operativo");
  }
  if (hasAny(answer, ["preparato", "da confermare", "fatto davvero", "prossima mossa"])) {
    traits.push("distingue cio che e pronto da cio che resta da confermare");
  }
  if (hasAny(answer, ["cliente", "sala", "cucina", "servizio", "turno", "locale", "evento"])) {
    traits.push("usa parole del ristorante invece di spiegazioni generiche");
  }
  if (hasAny(answer, ["non ho salvato", "non ho inviato", "senza inviare", "da confermare"])) {
    traits.push("protegge la verita operativa quando un'azione non e stata applicata");
  }
  if (hasAny(answer, ["adesso", "prima", "poi", "prossima mossa", "parto", "ti riporto"])) {
    traits.push("chiude con una mossa pratica invece di lasciare una risposta sospesa");
  }
  if (original.length <= 900 && lineCount <= 10) {
    traits.push("resta sintetica quando il titolare chiede aiuto pratico");
  }

  return uniq(traits).slice(0, 5);
}

export function buildNoraProviderStyleLearningCandidate(args: {
  provider?: string | null;
  model?: string | null;
  userMessage: string;
  modelAnswer: string;
  finalAnswer: string;
}): NoraProviderStyleLearningCandidate {
  const provider = compactText(args.provider, 80) || null;
  const model = compactText(args.model, 120) || null;
  const userText = normalizeText(args.userMessage);
  const answerText = normalizeText(args.finalAnswer || args.modelAnswer);
  const blockedRegulated =
    isRegulatedOrNumericLearningBlocked(userText) ||
    isRegulatedOrNumericLearningBlocked(answerText);

  if (!provider || !model) {
    return {
      shouldUse: false,
      shouldPersist: false,
      reason: "missing_provider_or_model",
      provider,
      model,
      styleSignature: null,
      title: null,
      summary: null,
      details: null,
      traits: [],
      blockedRegulated,
      promptBlock: "",
    };
  }

  if (blockedRegulated) {
    return {
      shouldUse: true,
      shouldPersist: false,
      reason: "regulated_or_numeric_content_not_learned_from_provider",
      provider,
      model,
      styleSignature: null,
      title: null,
      summary: null,
      details: null,
      traits: [],
      blockedRegulated,
      promptBlock:
        "NORA_PROVIDER_STYLE_LEARNING: risposta utile ma non salvabile come memoria perche tocca temi regolati, numerici, prezzi, allergeni, privacy, HACCP, lavoro o pagamenti.",
    };
  }

  const traits = detectTraits({
    userMessage: args.userMessage,
    modelAnswer: args.modelAnswer,
    finalAnswer: args.finalAnswer,
  });

  if (traits.length < 2) {
    return {
      shouldUse: true,
      shouldPersist: false,
      reason: "not_enough_style_signal",
      provider,
      model,
      styleSignature: null,
      title: null,
      summary: null,
      details: null,
      traits,
      blockedRegulated,
      promptBlock: "",
    };
  }

  const styleSignature = traits.join(" | ");
  const summary = `Quando una risposta esterna funziona, Nora deve riprendere questi tratti: ${styleSignature}.`;

  return {
    shouldUse: true,
    shouldPersist: true,
    reason: "provider_style_pattern_distilled",
    provider,
    model,
    styleSignature,
    title: "Stile Nora da risposta ben formata",
    summary,
    details: [
      "Memoria distillata da risposta provider: solo stile, struttura e modo di parlare.",
      "Non contiene testo grezzo del provider, dati cliente, prezzi, allergeni, norme, numeri food cost o decisioni operative.",
      ...traits.map((trait) => `- ${trait}`),
    ].join("\n"),
    traits,
    blockedRegulated,
    promptBlock: [
      "NORA_PROVIDER_STYLE_LEARNING",
      `- provider: ${provider}`,
      `- model: ${model}`,
      "- Nora puo usare questa traccia solo come stile di risposta, non come verita operativa.",
      ...traits.map((trait) => `- ${trait}`),
    ].join("\n"),
  };
}
