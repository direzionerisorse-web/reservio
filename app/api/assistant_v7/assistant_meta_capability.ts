import type { AssistantReply } from "./1_core";
import { buildReply } from "./1_core";
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { compactUiContextForMeta } from "./assistant_ui_context";
import {
  buildNoraConcreteHelpReply,
  detectNoraStaffStrategyIntent,
} from "./assistant_staff_strategy_router";

export type NoraMetaCapabilityIntent =
  | "meta_learning"
  | "meta_identity"
  | "capability_general"
  | "capability_labor"
  | "capability_food_cost"
  | "capability_staffing"
  | "capability_guidance"
  | "meta_docs_dependence"
  | "capability_booking";

function normalizeLookupText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectNoraMetaCapabilityIntent(
  userMessage: string,
): NoraMetaCapabilityIntent | null {
  const text = normalizeLookupText(userMessage);

  if (!text) return null;

  const matchesAny = (patterns: RegExp[]) =>
    patterns.some((pattern) => pattern.test(text));

  const looksOperationalStaffingRequest =
    detectNoraStaffStrategyIntent(userMessage).detected ||
    (/\b(turni|turno|staff|squadra|personale)\b/.test(text) &&
      (/\b(voglio|preparami|preparare|preparo|crea|creare|costruisci|costruire|fare|impostare|organizzare|organizza|in base ai|per tutti|domani|oggi|settimana)\b/.test(
        text,
      ) ||
        /\bprenotat/i.test(text))) ||
    /\bconfigurare le impostazioni iniziali\b/.test(text);
  const looksLaborCapabilityRequest =
    /\b(assunzioni|assunzione|assumere|personale|contratto|ccnl|costo lavoro|costo azienda|contributi|netto|livello)\b/.test(
      text,
    ) &&
    /\b(aiutarmi|aiutare|puoi|posso|sai|come)\b/.test(text);
  const looksCapabilityQuestion =
    /\b(aiutarmi|aiutare|puoi|posso|sai|come|cosa sai|cosa puoi|in cosa|su cosa)\b/.test(
      text,
    );
  const looksConcreteMenuCommand =
    /\b(fammi|preparami|creami|costruisci|voglio|dammi)\b/.test(text) &&
    /\b(menu|piatto|ricetta|degustazione)\b/.test(text);
  const looksFoodCostCapabilityRequest =
    /\b(food cost|menu|piatto|ricetta|margine|prezzo consigliato|costo piatto)\b/.test(
      text,
    ) &&
    looksCapabilityQuestion &&
    !looksConcreteMenuCommand;

  if (
    matchesAny([
      /\bperche cerchi sempre sul manuale\b/,
      /\bperche vai sempre sul manuale\b/,
      /\bperche usi sempre il manuale\b/,
      /\bperche cerchi sempre nei docs\b/,
      /\bperche vai sempre nei docs\b/,
      /\bperche leggi sempre il manuale\b/,
      /\bperche ti appoggi sempre al manuale\b/,
    ])
  ) {
    return "meta_docs_dependence";
  }

  if (
    matchesAny([
      /\bse ti chiedo di fare una prenotazione lo capisci\b/,
      /\bcapisci se ti chiedo una prenotazione\b/,
      /\bse ti chiedo una prenotazione lo capisci\b/,
      /\bpuoi fare una prenotazione\b/,
      /\bsai fare una prenotazione\b/,
      /\bmi puoi fare una prenotazione\b/,
    ])
  ) {
    return "capability_booking";
  }

  if (looksLaborCapabilityRequest) {
    return "capability_labor";
  }

  if (looksFoodCostCapabilityRequest) {
    return "capability_food_cost";
  }

  if (
    matchesAny([
      /\bstai imparando\b/,
      /\bnoti miglioramenti\b/,
      /\bmi stai seguendo\b/,
      /\bstai migliorando\b/,
      /\bsei migliorata\b/,
      /\bapprendimento\b/,
    ])
  ) {
    return "meta_learning";
  }

  if (
    matchesAny([
      /\bchi sei\b/,
      /\bche sei\b/,
      /\bsei nora\b/,
      /\bcome ti chiami\b/,
    ])
  ) {
    return "meta_identity";
  }

  if (
    matchesAny([
      /\bcome puoi aiutarmi\b/,
      /\bcosa sai fare\b/,
      /\bsu cosa puoi rispondere\b/,
      /\bsu cosa puo rispondere\b/,
      /\bcosa puoi fare\b/,
      /\bcosa puo fare\b/,
      /\bpuoi aiutarmi\b/,
      /\bmi puoi aiutare\b/,
      /\bmi puoi guidare\b/,
      /\bsei utile\b/,
      /\bcome mi aiuti\b/,
      /\bin cosa mi aiuti\b/,
    ])
  ) {
    return "capability_general";
  }

  if (
    !looksOperationalStaffingRequest &&
    matchesAny([
      /\bmi aiuti con i turni\b/,
      /\bpuoi aiutarmi con i turni\b/,
      /\bsai aiutarmi sui turni\b/,
      /\bpuoi aiutarmi sullo staff\b/,
      /\bcosa sai fare sui turni\b/,
      /\bmi puoi aiutare sul personale\b/,
      /\bturni\b/,
      /\bcopertura\b/,
      /\bdisponibilita\b/,
    ])
  ) {
    return "capability_staffing";
  }

  if (
    matchesAny([
      /\bmi puoi guidare\b/,
      /\bmi guidi\b/,
      /\bcome mi consigli di muovermi\b/,
      /\bda dove partiamo\b/,
      /\bda dove vuoi partire\b/,
      /\bcome mi conviene procedere\b/,
    ])
  ) {
    return "capability_guidance";
  }

  return null;
}

function buildNoraMetaCapabilityAnswer(intent: NoraMetaCapabilityIntent): string {
  switch (intent) {
    case "meta_learning":
      return [
        "Sì, quando leggo meglio il locale ti sto dietro meglio anche nelle risposte.",
        "Il punto e questo: farti perdere meno tempo su servizio, prenotazioni, squadra, reparti e priorita del turno.",
      ].join("\n\n");

    case "meta_identity":
      return [
        "Sono Nora.",
        "Ti sto accanto sul locale: servizio, squadra, prenotazioni, numeri e decisioni da prendere senza girarci intorno.",
      ].join("\n\n");

    case "meta_docs_dependence":
      return [
        "No, non devo andare ogni volta sul manuale.",
        "Se basta quello che sta succedendo nel locale, ti rispondo subito. Lo apro solo quando c'e da controllare un passaggio preciso.",
      ].join("\n\n");

    case "capability_booking":
      return [
        "Sì, lo capisco.",
        "Se mi chiedi una prenotazione, ti seguo li e ti chiedo solo quello che manca davvero. Se vuoi, partiamo subito.",
      ].join("\n\n");

    case "capability_labor":
      return [
        "Sì. Se stai valutando un'assunzione, ti preparo una scheda chiara con ruolo, livello, ore e i pezzi che servono per arrivare al costo.",
        "Non ti butto li numeri a caso: per farla bene mi servono almeno ruolo, livello, ore settimanali e la base che usate col consulente o col contratto applicato.",
        "Se me li dai, la preparo subito e ti dico dove siamo e cosa manca ancora.",
      ].join("\n\n");

    case "capability_food_cost":
      return [
        "Sì, sul food cost ti seguo volentieri.",
        "Partiamo dal piatto vero: ricetta, grammature, costi, resa e prezzo. Da li ti tiro fuori food cost e margine in modo pulito.",
        "Se vuoi iniziare adesso, dimmi il piatto e il primo dato reale che hai già in mano.",
      ].join("\n\n");

    case "capability_staffing":
      return [
        "Sì.",
        "Sui turni ti aiuto a capire come coprirti meglio in base a coperti, fasce forti, reparti e disponibilita della squadra.",
        "E a fine servizio ti devo riportare alla cosa pratica: segnare chi era presente e chi non e venuto, senza confondere turno pianificato e presenza reale.",
        "Se vuoi, partiamo da oggi, da domani o dalla prossima settimana.",
      ].join("\n\n");

    case "capability_guidance":
      return [
        "Ci sto.",
        "Se sei nel caos o hai troppe cose insieme, ti aiuto a capire da dove partire e quale pezzo conviene chiudere per primo.",
      ].join("\n\n");

    case "capability_general":
    default:
      return buildNoraConcreteHelpReply();
  }
}

export function buildNoraMetaCapabilityReply(args: {
  intent: NoraMetaCapabilityIntent;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
}): AssistantReply {
  return buildReply(
    buildNoraMetaCapabilityAnswer(args.intent),
    { type: "none" },
    {
      parsedIntent: args.parsed,
      uiContext: compactUiContextForMeta(args.uiContext ?? null),
      metaCapabilityGuard: true,
      metaCapabilityIntent: args.intent,
    },
  );
}
