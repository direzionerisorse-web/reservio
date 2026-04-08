import type { AssistantReply } from "./1_core";
import { buildReply } from "./1_core";
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { compactUiContextForMeta } from "./assistant_ui_context";

export type NoraMetaCapabilityIntent =
  | "meta_learning"
  | "meta_identity"
  | "capability_general"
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
      /\bruoli\b/,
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
        "Sono Nora, la tua assistente operativa per il locale.",
        "Ti aiuto a leggere la situazione del servizio, mettere ordine nelle priorità e usare bene il gestionale senza perdere tempo.",
      ].join("\n\n");

    case "meta_docs_dependence":
      return [
        "No, non devo appoggiarmi al manuale per ogni cosa.",
        "Se il contesto del turno basta, ti rispondo subito in modo operativo. Il manuale lo uso solo quando serve davvero un passaggio preciso o una procedura da verificare.",
      ].join("\n\n");

    case "capability_booking":
      return [
        "Sì, lo capisco.",
        "Se mi chiedi una prenotazione entro nel flow giusto e ti chiedo solo il dato che manca davvero. Se vuoi, partiamo subito.",
      ].join("\n\n");

    case "capability_staffing":
      return [
        "Sì, posso aiutarti anche sui turni.",
        "Posso costruire una base partendo da coperti, reparti, fasce forti, ruoli e disponibilità della squadra.",
        "Posso aiutarti a distribuire meglio sala, cucina, accoglienza e passaggi scoperti.",
        "Dimmi solo se vuoi partire da oggi, domani o dalla prossima settimana.",
      ].join("\n\n");

    case "capability_guidance":
      return [
        "Sì, posso guidarti passo passo nelle priorità del locale.",
        "Ti aiuto a capire da dove conviene partire, cosa stringe davvero adesso e quale passaggio conviene chiudere prima per tenere bene il servizio.",
      ].join("\n\n");

    case "capability_general":
    default:
      return [
        "Posso aiutarti a tenere in ordine il servizio e a muoverti bene nel locale durante il turno.",
        "Ti posso dare una lettura pratica della giornata, aiutarti su prenotazioni, tavoli, accoglienza, reparti, squadra, priorità operative e passaggi da chiudere.",
        "Posso anche guidarti nella costruzione dei turni e nell'uso del gestionale con un linguaggio da sala, non da software.",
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
