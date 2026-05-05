export type NoraVisibleLanguageGuardResult = {
  version: "N.visible.language.guard.1";
  text: string;
  changed: boolean;
  blockedTerms: string[];
};

type VisibleReplacement = {
  pattern: RegExp;
  replacement: string;
  term: string;
};

const VISIBLE_REPLACEMENTS: VisibleReplacement[] = [
  { pattern: /\bbuilder\b/gi, replacement: "strumento", term: "builder" },
  { pattern: /\bdebug\b/gi, replacement: "controllo tecnico interno", term: "debug" },
  { pattern: /\bruntime\b/gi, replacement: "sistema", term: "runtime" },
  { pattern: /\bfallback\b/gi, replacement: "risposta di sicurezza", term: "fallback" },
  { pattern: /\bintent\b/gi, replacement: "richiesta", term: "intent" },
  { pattern: /\brouter\b/gi, replacement: "percorso", term: "router" },
  { pattern: /\bflow\b/gi, replacement: "percorso", term: "flow" },
  { pattern: /\btask state\b/gi, replacement: "punto aperto", term: "task state" },
  { pattern: /\bLLM\b/g, replacement: "modello esterno", term: "LLM" },
  { pattern: /\bllm\b/g, replacement: "modello esterno", term: "llm" },
  { pattern: /\bRAG\b/g, replacement: "fonti disponibili", term: "RAG" },
  { pattern: /\brag\b/g, replacement: "fonti disponibili", term: "rag" },
  { pattern: /\bpayload\b/gi, replacement: "dati disponibili", term: "payload" },
  { pattern: /\bbaseline\b/gi, replacement: "base", term: "baseline" },
  {
    pattern: /\bsource state\b/gi,
    replacement: "stato delle fonti",
    term: "source state",
  },
  { pattern: /\blane\b/gi, replacement: "percorso", term: "lane" },
  { pattern: /\bdining_room\b/gi, replacement: "sala", term: "dining_room" },
  { pattern: /\bkitchen\b/gi, replacement: "cucina", term: "kitchen" },
  { pattern: /\bhosting\b/gi, replacement: "accoglienza", term: "hosting" },
  { pattern: /\broster\b/gi, replacement: "personale", term: "roster" },
  { pattern: /\bblocco unico\b/gi, replacement: "fascia principale", term: "blocco unico" },
];

function cleanSpacing(input: string) {
  return input
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function guardNoraVisibleLanguage(input: unknown): NoraVisibleLanguageGuardResult {
  let text = String(input || "").trim();
  const original = text;
  const blockedTerms: string[] = [];

  if (!text) {
    return {
      version: "N.visible.language.guard.1",
      text: "",
      changed: false,
      blockedTerms,
    };
  }

  for (const item of VISIBLE_REPLACEMENTS) {
    if (item.pattern.test(text)) {
      blockedTerms.push(item.term);
      item.pattern.lastIndex = 0;
      text = text.replace(item.pattern, item.replacement);
    }
  }

  text = cleanSpacing(text);

  return {
    version: "N.visible.language.guard.1",
    text,
    changed: text !== original,
    blockedTerms: Array.from(new Set(blockedTerms)),
  };
}
