import type { NoraDomainWorkingMemoryDecision } from "./assistant_nora_domain_working_memory";
import type { NoraCorrectionCapture } from "./assistant_nora_correction_capture";
import type { NoraPersistentOperationalMemoryCandidate } from "./assistant_persistent_operational_memory_candidate";

export type NoraMemoryIdentityKind =
  | "operational_memory"
  | "local_preference"
  | "user_correction_preference"
  | "open_decision"
  | "external_source"
  | "numeric_data"
  | "regulated_rule"
  | "session_context"
  | "discardable_noise";

export type NoraMemoryPersistenceClass =
  | "persistent_candidate"
  | "session_only"
  | "external_only"
  | "regulated_review"
  | "verified_numeric_only"
  | "discard";

export type NoraMemoryIdentity = {
  shouldUse: true;
  version: "N.memory.identity.1";
  kind: NoraMemoryIdentityKind;
  persistenceClass: NoraMemoryPersistenceClass;
  reason: string;
  identityLine: string;
  truthBoundaryLine: string;
  promptBlock: string;
  summary: string;
};

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function includesAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function isPreferenceMessage(userMessage?: string | null) {
  const text = safeLower(userMessage);
  if (!text) return false;

  return includesAny(text, [
    "preferisco",
    "preferiamo",
    "di solito",
    "da noi",
    "nel nostro locale",
    "nel locale",
    "nostra abitudine",
    "nostro standard",
    "facciamo sempre",
    "non facciamo mai",
  ]);
}

function hasNumericSignal(userMessage?: string | null) {
  const text = safeLower(userMessage);
  if (!text) return false;

  return /\d/.test(text) || includesAny(text, ["percentuale", "margine", "costo", "prezzo", "grammi", "kg", "litri"]);
}

function lineFor(kind: NoraMemoryIdentityKind) {
  switch (kind) {
    case "operational_memory":
      return "Ricordo operativo: una decisione o priorita del locale che puo servire nei prossimi turni.";
    case "local_preference":
      return "Preferenza locale: abitudine o standard dichiarato dal titolare, da usare con prudenza finche non viene salvato.";
    case "user_correction_preference":
      return "Correzione del titolare: preferenza di tono, stile o procedura da usare solo se chiara e governata.";
    case "open_decision":
      return "Decisione aperta: punto da chiudere, presidiare o riprendere, ma non ancora memoria stabile.";
    case "external_source":
      return "Fonte esterna: materiale fuori dal locale, utile come riferimento ma non come regola interna.";
    case "numeric_data":
      return "Dato numerico: prezzo, costo, margine o quantita; diventa memoria solo se arriva da dato reale verificato.";
    case "regulated_rule":
      return "Regola regolata: tema che richiede fonte o responsabile competente, non memoria libera del locale.";
    case "session_context":
      return "Contesto di sessione: aiuta a continuare il discorso adesso, non a ricordarlo in futuro.";
    case "discardable_noise":
    default:
      return "Rumore: segnale debole, generico o non utile da ricordare.";
  }
}

function boundaryFor(kind: NoraMemoryIdentityKind) {
  switch (kind) {
    case "operational_memory":
      return "Puo essere candidato al salvataggio solo se il sistema lo conferma davvero.";
    case "local_preference":
      return "Non dire che il locale lo preferisce sempre se non e salvato o chiaramente dichiarato nel turno.";
    case "user_correction_preference":
      return "Non dire che Nora lo ricordera se la correzione non e stata salvata e verificata dal sistema.";
    case "open_decision":
      return "Tienila come punto aperto, senza promettere memoria futura.";
    case "external_source":
      return "Dichiarala come riferimento esterno; non trasformarla in procedura del locale.";
    case "numeric_data":
      return "Non fissare numeri, margini o costi come reali se mancano input verificati.";
    case "regulated_rule":
      return "Non presentarla come verita normativa o procedura approvata senza fonte valida.";
    case "session_context":
      return "Usala per rispondere meglio ora, non per annunciare apprendimento.";
    case "discardable_noise":
    default:
      return "Scartala e non annunciare salvataggi o apprendimento.";
  }
}

function persistenceClassFor(kind: NoraMemoryIdentityKind): NoraMemoryPersistenceClass {
  switch (kind) {
    case "operational_memory":
    case "user_correction_preference":
      return "persistent_candidate";
    case "local_preference":
    case "open_decision":
    case "session_context":
      return "session_only";
    case "external_source":
      return "external_only";
    case "numeric_data":
      return "verified_numeric_only";
    case "regulated_rule":
      return "regulated_review";
    case "discardable_noise":
    default:
      return "discard";
  }
}

function resolveIdentity(args: {
  domainWorkingMemory?: NoraDomainWorkingMemoryDecision | null;
  candidate: NoraPersistentOperationalMemoryCandidate;
  correctionCapture?: NoraCorrectionCapture | null;
  userMessage?: string | null;
}): { kind: NoraMemoryIdentityKind; reason: string } {
  const item = args.domainWorkingMemory?.active || null;
  const correctionCapture = args.correctionCapture ?? null;

  if (correctionCapture?.shouldUse) {
    if (correctionCapture.decision === "persistent_candidate") {
      return {
        kind: "user_correction_preference",
        reason: `correction_capture:${correctionCapture.classification}:${correctionCapture.reason}`,
      };
    }

    if (
      correctionCapture.decision === "session_only" ||
      correctionCapture.decision === "suggested"
    ) {
      return {
        kind: "session_context",
        reason: `correction_capture:${correctionCapture.decision}:${correctionCapture.reason}`,
      };
    }
  }

  if (item?.regulated) {
    return { kind: "regulated_rule", reason: `regulated_domain:${item.domain}` };
  }

  if (item?.needsSources || item?.kind === "source_research") {
    return { kind: "external_source", reason: "source_research_or_external_reference" };
  }

  if (item?.domain === "food_cost_menu") {
    return { kind: "numeric_data", reason: "food_cost_domain" };
  }

  if (args.candidate.shouldRemember) {
    return { kind: "operational_memory", reason: args.candidate.reason };
  }

  if (args.candidate.priorityKind || args.candidate.decisionMode) {
    return { kind: "open_decision", reason: args.candidate.reason || "open_operational_decision" };
  }

  if (isPreferenceMessage(args.userMessage)) {
    return { kind: "local_preference", reason: "owner_preference_language" };
  }

  if (hasNumericSignal(args.userMessage)) {
    return { kind: "numeric_data", reason: "numeric_user_signal" };
  }

  if (item) {
    return { kind: "session_context", reason: `domain_session_context:${item.domain}` };
  }

  return { kind: "discardable_noise", reason: "no_reliable_memory_identity" };
}

function buildPromptBlock(identity: Omit<NoraMemoryIdentity, "promptBlock">) {
  return [
    "NORA_MEMORY_IDENTITY_V1",
    `- kind: ${identity.kind}`,
    `- persistence: ${identity.persistenceClass}`,
    `- reason: ${identity.reason}`,
    `- Identita memoria: ${identity.identityLine}`,
    `- Confine verita: ${identity.truthBoundaryLine}`,
    "- Regola: prima di usare o salvare una traccia, Nora deve capire che tipo di memoria sta maneggiando.",
    "- Ricordo operativo, preferenza locale, decisione aperta, fonte esterna, dato numerico e regola regolata non sono la stessa cosa.",
    "- Se il sistema non conferma il salvataggio, Nora non deve dire che ha ricordato, imparato o salvato.",
  ].join("\n");
}

export function buildNoraMemoryIdentity(args: {
  domainWorkingMemory?: NoraDomainWorkingMemoryDecision | null;
  candidate: NoraPersistentOperationalMemoryCandidate;
  correctionCapture?: NoraCorrectionCapture | null;
  userMessage?: string | null;
}): NoraMemoryIdentity {
  const resolved = resolveIdentity(args);
  const identityWithoutPrompt: Omit<NoraMemoryIdentity, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.identity.1",
    kind: resolved.kind,
    persistenceClass: persistenceClassFor(resolved.kind),
    reason: resolved.reason,
    identityLine: lineFor(resolved.kind),
    truthBoundaryLine: boundaryFor(resolved.kind),
    summary: `memory_identity:${resolved.kind}:${resolved.reason}`,
  };

  return {
    ...identityWithoutPrompt,
    promptBlock: buildPromptBlock(identityWithoutPrompt),
  };
}
