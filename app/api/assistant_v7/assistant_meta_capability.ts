import type { AssistantReply } from "./1_core";
import { buildReply } from "./1_core";
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { compactUiContextForMeta } from "./assistant_ui_context";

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
  const looksFoodCostCapabilityRequest =
    /\b(food cost|menu|piatto|ricetta|margine|prezzo consigliato|costo piatto)\b/.test(
      text,
    ) && /\b(aiutarmi|aiutare|puoi|posso|sai|costruire|creare|menu)\b/.test(text);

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
        "Sì, noto miglioramenti quando riesco a leggere meglio il locale e a risponderti in modo più utile.",
        "Il punto non è parlare in modo elegante, ma aiutarti meglio su servizio, prenotazioni, squadra, reparti e priorità del turno.",
      ].join("\n\n");

    case "meta_identity":
      return [
        "Sono Nora.",
        "Ti do una mano sul locale: servizio, squadra, prenotazioni, numeri e decisioni da prendere senza perdere tempo.",
      ].join("\n\n");

    case "meta_docs_dependence":
      return [
        "No. Non devo andare sul manuale per ogni cosa.",
        "Se basta quello che sta succedendo nel locale, ti rispondo subito. Lo apro solo quando serve davvero controllare un passaggio preciso.",
      ].join("\n\n");

    case "capability_booking":
      return [
        "Sì, lo capisco.",
        "Se mi chiedi una prenotazione, ti seguo lì e ti chiedo solo quello che manca davvero. Se vuoi, partiamo subito.",
      ].join("\n\n");

    case "capability_labor":
      return [
        "Sì. Se stai valutando un'assunzione, ti preparo una scheda chiara con ruolo, livello, ore e quello che manca per arrivare al costo.",
        "Non ti sparo numeri a caso: per farla bene mi servono almeno ruolo, livello, ore settimanali e la base che usate col consulente o col contratto applicato.",
        "Se me li dai, la preparo subito e ti dico dove siamo e cosa manca ancora.",
      ].join("\n\n");

    case "capability_food_cost":
      return [
        "Sì, sul food cost ti aiuto volentieri.",
        "Partiamo dal piatto vero: ricetta, grammature, costi, resa e prezzo. Da lì ti tiro fuori food cost e margine in modo pulito.",
        "Se vuoi iniziare adesso, dimmi il piatto e il primo dato reale che hai già in mano.",
      ].join("\n\n");

    case "capability_staffing":
      return [
        "Sì, certo.",
        "Sui turni ti aiuto a capire come coprirti meglio in base a coperti, fasce forti, reparti e disponibilita della squadra.",
        "Se vuoi, partiamo da oggi, da domani o dalla prossima settimana.",
      ].join("\n\n");

    case "capability_guidance":
      return [
        "Sì.",
        "Se sei nel caos o hai troppe cose insieme, ti aiuto a capire da dove partire e quale pezzo conviene chiudere per primo.",
      ].join("\n\n");

    case "capability_general":
    default:
      return [
        "Posso aiutarti su quello che stai vivendo nel locale: servizio, prenotazioni, tavoli, squadra, eventi, menu, fornitori e decisioni da prendere al volo.",
        "Quando serve, ti aiuto anche su turni, food cost, margini e problemi con i clienti.",
        "Sui temi delicati come assunzioni, HACCP, allergeni o privacy ti aiuto a mettere in ordine i dati e a capire il passo giusto, senza inventare numeri o regole.",
      ].join("\n\n");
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
