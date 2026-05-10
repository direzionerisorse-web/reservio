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

function compactText(value: unknown, max = 280): string {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function hasAny(text: string, signals: string[]): boolean {
  return signals.some((signal) => {
    const normalizedSignal = normalizeText(signal);
    return normalizedSignal ? text.includes(normalizedSignal) : false;
  });
}

export function shouldUseMenuWebResearch(message: string): boolean {
  const text = normalizeText(message);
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

  return hasAny(text, menuSignals) || hasAny(text, ["fallo", "aggiornalo"]);
}

function inferMenuResearchFocus(args: {
  message: string;
  flowData?: Record<string, unknown> | null;
}): string {
  const text = normalizeText(args.message);
  const menuKind = String(args.flowData?.menuKind || "").trim();

  if (menuKind === "event" || hasAny(text, ["evento", "festa", "compleanno", "banchetto"])) {
    return "menu evento ristorante idee moderne buffet aperitivo bambini adulti Italia";
  }

  if (menuKind === "beverage" || hasAny(text, ["beverage", "vini", "cocktail", "drink"])) {
    return "carta beverage ristorante cocktail vini tendenze servizio Italia";
  }

  if (menuKind === "tasting" || hasAny(text, ["degustazione", "percorso"])) {
    return "menu degustazione ristorante moderno stagionale idee attuali Italia";
  }

  if (menuKind === "weekend" || hasAny(text, ["weekend", "fine settimana", "sabato", "domenica"])) {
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

function sourceToOperationalHint(source: NoraWebSourceMeta): string | null {
  const title = compactText(source.title, 120);
  const snippet = compactText(source.snippet, 220);

  const raw = [title, snippet].filter(Boolean).join(" — ");
  if (!raw) return null;

  return raw;
}

function buildMenuWebExecutiveBlock(sources: NoraWebSourceMeta[]): string {
  const hints = sources
    .map(sourceToOperationalHint)
    .filter((hint): hint is string => Boolean(hint))
    .slice(0, 4);

  if (hints.length === 0) {
    return [
      "## Linea più attuale",
      "",
      "La terrei più contemporanea senza complicarla:",
      "",
      "- meno piatti, ma più leggibili;",
      "- una proposta stagionale forte;",
      "- un elemento conviviale da condividere;",
      "- una nota vegetale o fresca per alleggerire;",
      "- nomi semplici, niente descrizioni troppo lunghe.",
    ].join("\n");
  }

  return [
    "## Linea più attuale",
    "",
    "La renderei più moderna così, senza copiare menu di altri:",
    "",
    "- una carta più corta e più facile da leggere;",
    "- piatti con stagionalità evidente, non solo decorativa;",
    "- una proposta da condividere, utile per tavoli di gruppo;",
    "- una parte vegetale curata, anche se il locale resta tradizionale;",
    "- descrizioni più pulite: nome chiaro, ingredienti principali, niente poesia inutile.",
    "",
    "Spunti letti e trasformati in chiave operativa:",
    "",
    ...hints.map((hint) => `- ${hint};`),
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

  if (!shouldUseMenuWebResearch(args.message)) {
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
      [
        baseAnswer,
        "",
        buildMenuWebExecutiveBlock(sources),
      ].join("\n"),
    ),
    usedWeb: true,
    sources,
  };
}