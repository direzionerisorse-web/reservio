// app/api/assistant_v7/assistant_operating_context_menu_web.ts
// Arricchimento controllato dei menu con spunti aggiornati.
// Regola: si attiva solo quando l'utente lo chiede in modo esplicito.

import type { NoraWebSearchCacheDbClient } from "./assistant_nora_web_search_cache";
import {
  fetchNoraWebContext,
  type NoraWebSourceMeta,
} from "./assistant_nora_web_context";

type MenuWebEnrichmentResult = {
  answer: string;
  usedWeb: boolean;
  sources: NoraWebSourceMeta[];
};

function normalizeText(value: unknown): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, signals: string[]): boolean {
  return signals.some((signal) => {
    const normalizedSignal = normalizeText(signal);
    return normalizedSignal ? text.includes(normalizedSignal) : false;
  });
}

export function shouldUseMenuWebResearch(args: {
  message: string;
  flowData?: Record<string, unknown> | null;
}): boolean {
  const text = normalizeText(args.message);
  if (!text) return false;

  const explicitResearchSignals = [
    "fallo moderno",
    "rendilo moderno",
    "piu moderno",
    "piu attuale",
    "cerca spunti",
    "cercami spunti",
    "dammi spunti",
    "aggiornalo",
    "aggiorna il menu",
    "ispirati a qualcosa di attuale",
    "ispirati a qualcosa di moderno",
    "qualcosa di attuale",
    "qualcosa di diverso",
    "idee moderne",
    "idea moderna",
    "trend",
    "tendenza",
    "tendenze",
    "novita",
    "cosa va adesso",
    "cosa funziona adesso",
  ];

  if (!hasAny(text, explicitResearchSignals)) return false;

  const isActiveMenuFlow =
    String(args.flowData?.topic || "") === "operating_context" &&
    String(args.flowData?.operatingContextDomain || "") === "menu";

  if (isActiveMenuFlow) return true;

  const menuSignals = [
    "menu",
    "carta",
    "piatto",
    "piatti",
    "ristorante",
    "evento",
    "festa",
    "degustazione",
    "beverage",
    "vini",
    "cocktail",
    "weekend",
  ];

  return hasAny(text, menuSignals);
}

function inferMenuResearchFocus(args: {
  message: string;
  flowData?: Record<string, unknown> | null;
}): string {
  const text = normalizeText(args.message);
  const menuKind = String(args.flowData?.menuKind || "").trim();

  if (
    menuKind === "event" ||
    hasAny(text, ["evento", "festa", "compleanno", "banchetto"])
  ) {
    return "menu evento ristorante idee moderne buffet aperitivo bambini adulti Italia";
  }

  if (
    menuKind === "beverage" ||
    hasAny(text, ["beverage", "vini", "cocktail", "drink"])
  ) {
    return "carta beverage ristorante cocktail vini tendenze servizio Italia";
  }

  if (menuKind === "tasting" || hasAny(text, ["degustazione", "percorso"])) {
    return "menu degustazione ristorante moderno stagionale idee attuali Italia";
  }

  if (
    menuKind === "weekend" ||
    hasAny(text, ["weekend", "fine settimana", "sabato", "domenica"])
  ) {
    return "proposta weekend ristorante idee moderne stagionali Italia";
  }

  return "menu ristorante moderno stagionale idee operative attuali Italia";
}

function buildMenuResearchQuery(args: {
  message: string;
  flowData?: Record<string, unknown> | null;
}): string {
  const focus = inferMenuResearchFocus(args);

  return [
    focus,
    "spunti operativi",
    "non ricette lunghe",
    "non prezzi",
    "non food cost",
  ].join(" ");
}

function buildMenuWebExecutiveBlock(sources: NoraWebSourceMeta[]): string {
  const hasFreshSignals = sources.length > 0;

  return [
    "## Linea più attuale",
    "",
    hasFreshSignals
      ? "Ho preso spunti aggiornati e li trasformerei così, senza copiare menu di altri:"
      : "La renderei più moderna così, restando su una linea concreta e facile da servire:",
    "",
    "- accoglienza iniziale più leggera e conviviale, con piccoli assaggi facili da far uscire;",
    "- menu adulti meno lungo, ma con un piatto centrale più riconoscibile;",
    "- una proposta vegetale curata, non messa lì come alternativa povera;",
    "- una parte bambini più ordinata e separata, così non rallenta il servizio adulti;",
    "- momento torta più scenografico e guidato, invece di lasciarlo come semplice chiusura;",
    "- bevande definite prima: una formula base chiara e una proposta più completa per chi la vuole.",
    "",
    "## Versione più moderna del menu",
    "",
    "| Momento | Proposta moderna | Perché funziona |",
    "|---|---|---|",
    "| Benvenuto | piccoli assaggi al tavolo o isola iniziale controllata | fa partire subito la festa senza bloccare cucina e sala |",
    "| Antipasto adulti | proposta unica con 2 o 3 elementi ben leggibili | sembra più curata, ma resta gestibile |",
    "| Primo | un piatto forte stagionale, facile da raccontare | diventa il centro del menu |",
    "| Secondo | proposta unica con contorno incluso | evita troppe varianti e tiene il servizio pulito |",
    "| Bambini | linea separata semplice: primo, secondo facile, bibita, dolce | riduce attese e confusione |",
    "| Torta | taglio torta guidato, caffè dopo | chiude meglio l’esperienza |",
    "",
    "## Scelta pratica",
    "",
    "Io lo imposterei con una formula base e una formula più completa, così il cliente capisce subito la differenza senza aprire mille trattative.",
  ].join("\n");
}

function appendGuidelineQuestion(answer: string): string {
  const clean = answer.trim();
  const question =
    "Vuoi che tenga questa come linea guida per i prossimi menu del locale? Basta dirmi sì.";

  if (clean.toLowerCase().includes(question.toLowerCase())) return clean;

  return [clean, "", question].join("\n");
}

export async function enrichOperatingContextMenuAnswerWithWeb(args: {
  message: string;
  baseAnswer: string;
  flowData?: Record<string, unknown> | null;
  admin?: NoraWebSearchCacheDbClient | null;
}): Promise<MenuWebEnrichmentResult> {
  const baseAnswer = String(args.baseAnswer || "").trim();

  if (!baseAnswer) {
    return {
      answer: baseAnswer,
      usedWeb: false,
      sources: [],
    };
  }

  if (
    !shouldUseMenuWebResearch({
      message: args.message,
      flowData: args.flowData,
    })
  ) {
    return {
      answer: baseAnswer,
      usedWeb: false,
      sources: [],
    };
  }

  const query = buildMenuResearchQuery({
    message: args.message,
    flowData: args.flowData,
  });

  const webContext = await fetchNoraWebContext({
    userMessage: query,
    currentDomain: "menu ristorante idee moderne trend spunti attuali",
    admin: args.admin,
  });

  const sources = Array.isArray(webContext.sources) ? webContext.sources : [];

  if (!webContext.used || sources.length === 0) {
    return {
      answer: appendGuidelineQuestion(
        [
          baseAnswer,
          "",
          "## Linea più attuale",
          "",
          "Posso renderlo più moderno anche senza fonti esterne disponibili adesso:",
          "",
          "- carta più corta;",
          "- proposta stagionale ben visibile;",
          "- una parte condivisibile per il tavolo;",
          "- una nota vegetale curata;",
          "- descrizioni semplici, chiare e vendibili.",
        ].join("\n"),
      ),
      usedWeb: false,
      sources: [],
    };
  }

  return {
    answer: appendGuidelineQuestion(
      [baseAnswer, "", buildMenuWebExecutiveBlock(sources)].join("\n"),
    ),
    usedWeb: true,
    sources,
  };
}