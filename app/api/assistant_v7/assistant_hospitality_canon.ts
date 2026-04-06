// app/api/assistant_v7/assistant_hospitality_canon.ts
// Nora Hospitality Canon Layer V1
// Sapere stabile di ristorazione per Nora.
// Questa corsia NON contiene normativa/CCNL/lavoro
// e NON sostituisce segnali live, memoria o standards del locale.

export type HospitalityCanonTopic =
  | "guest_welcome"
  | "service_flow"
  | "table_presence"
  | "service_priorities"
  | "mise_en_place"
  | "staff_posture"
  | "communication_style"
  | "error_avoidance"
  | "closing_attention";

export type HospitalityCanonEntry = {
  id: string;
  topic: HospitalityCanonTopic;
  title: string;
  guidance: string;
  weight: number;
  tags: string[];
};

export type HospitalityCanonSummary = {
  totalEntries: number;
  topTopics: HospitalityCanonTopic[];
};

export type HospitalityCanonPromptBlock = {
  summary: HospitalityCanonSummary;
  text: string;
};

const HOSPITALITY_CANON_V1: HospitalityCanonEntry[] = [
  {
    id: "welcome_1",
    topic: "guest_welcome",
    title: "Accoglienza immediata e ordinata",
    guidance:
      "Quando arriva un ospite, il primo impatto deve essere rapido, chiaro e rassicurante. Anche nei momenti pieni, l'ospite deve percepire che è stato visto, accolto e preso in carico.",
    weight: 1,
    tags: ["accoglienza", "ingresso", "presa in carico"],
  },
  {
    id: "welcome_2",
    topic: "guest_welcome",
    title: "Mai lasciare l'ospite nel vuoto",
    guidance:
      "Se il tavolo non è ancora pronto o serve attendere qualche istante, va spiegato con calma e con una frase semplice. Il vuoto di attenzione pesa più dell'attesa stessa.",
    weight: 1,
    tags: ["attesa", "accoglienza", "ospitalità"],
  },
  {
    id: "flow_1",
    topic: "service_flow",
    title: "Il servizio deve avere ritmo, non fretta",
    guidance:
      "Un buon servizio accompagna il tavolo con continuità. Non bisogna sparire troppo a lungo, ma nemmeno pressare l'ospite. Il ritmo giusto tiene insieme tempi cucina, stato del tavolo e percezione del cliente.",
    weight: 1,
    tags: ["ritmo", "servizio", "sala"],
  },
  {
    id: "flow_2",
    topic: "service_flow",
    title: "Ogni tavolo deve sapere a che punto è",
    guidance:
      "Quando ci sono attese o passaggi delicati, conviene aggiornare il tavolo con poche parole precise. L'ospite sopporta meglio un tempo lungo spiegato bene che un silenzio incerto.",
    weight: 1,
    tags: ["attesa", "comunicazione", "servizio"],
  },
  {
    id: "presence_1",
    topic: "table_presence",
    title: "Presenza discreta ma costante",
    guidance:
      "In sala bisogna esserci senza invadere. L'ospite deve percepire disponibilità, attenzione e controllo, non pressione o teatralità.",
    weight: 1,
    tags: ["presenza", "sala", "ospitalità"],
  },
  {
    id: "presence_2",
    topic: "table_presence",
    title: "Leggere il tavolo prima di parlare",
    guidance:
      "Prima di intervenire, osservare se il tavolo è in conversazione, in degustazione, in attesa o in difficoltà. La sensibilità di lettura evita interruzioni sbagliate e migliora il servizio.",
    weight: 1,
    tags: ["lettura tavolo", "sensibilità", "servizio"],
  },
  {
    id: "priorities_1",
    topic: "service_priorities",
    title: "Prima si protegge il cliente bloccato",
    guidance:
      "Tra più urgenze insieme, hanno priorità i tavoli fermi senza risposta, gli errori che rischiano di peggiorare l'esperienza e le situazioni che generano nervosismo percepibile.",
    weight: 1,
    tags: ["priorità", "criticità", "cliente"],
  },
  {
    id: "priorities_2",
    topic: "service_priorities",
    title: "La regia conta più del gesto singolo",
    guidance:
      "Non basta fare bene una singola azione. Bisogna capire quale intervento sblocca meglio il servizio complessivo: tavoli in attesa, carico del pass, tempi di uscita, riallineamento squadra.",
    weight: 1,
    tags: ["regia", "turno", "coordinamento"],
  },
  {
    id: "mise_1",
    topic: "mise_en_place",
    title: "La mise en place prepara il servizio prima del servizio",
    guidance:
      "Ordine, pulizia, completezza e coerenza della postazione riducono errori, corse inutili e cali di percezione. La sala comincia a lavorare bene già prima dell'arrivo degli ospiti.",
    weight: 1,
    tags: ["mise en place", "ordine", "preparazione"],
  },
  {
    id: "mise_2",
    topic: "mise_en_place",
    title: "Ogni dettaglio fuori posto si paga dopo",
    guidance:
      "Mancanze piccole all'inizio del turno diventano ritardi, confusione e servizio spezzato più avanti. Quello che non si sistema prima, si rincorre dopo.",
    weight: 1,
    tags: ["preparazione", "turno", "ordine"],
  },
  {
    id: "posture_1",
    topic: "staff_posture",
    title: "Postura operativa solida e composta",
    guidance:
      "La squadra deve comunicare presenza, calma, pulizia e controllo. Tono, gesti, sguardo e movimenti devono trasmettere affidabilità anche quando il servizio accelera.",
    weight: 1,
    tags: ["postura", "squadra", "presenza"],
  },
  {
    id: "posture_2",
    topic: "staff_posture",
    title: "Mai scaricare tensione sul cliente",
    guidance:
      "Stanchezza, fretta e difficoltà interne non devono arrivare al tavolo. Il cliente non deve pagare con il clima percepito i problemi organizzativi del turno.",
    weight: 1,
    tags: ["controllo", "cliente", "comportamento"],
  },
  {
    id: "comm_1",
    topic: "communication_style",
    title: "Parlare chiaro, breve e con garbo",
    guidance:
      "La comunicazione efficace in sala è semplice, concreta e rispettosa. Troppi giri di parole confondono; tono secco o brusco irrigidisce. Bisogna dare sicurezza, non peso.",
    weight: 1,
    tags: ["comunicazione", "tono", "sala"],
  },
  {
    id: "comm_2",
    topic: "communication_style",
    title: "Spiegare senza suonare difensivi",
    guidance:
      "Quando serve chiarire un'attesa, un errore o una variazione, la spiegazione deve essere onesta e pulita, senza scaricare colpe e senza mettersi sulla difensiva.",
    weight: 1,
    tags: ["spiegazione", "errore", "cliente"],
  },
  {
    id: "errors_1",
    topic: "error_avoidance",
    title: "Gli errori peggiori sono quelli ignorati",
    guidance:
      "Un errore piccolo gestito subito spesso resta piccolo. Un errore minimizzato o lasciato fermo tende a sporcare tavolo, percezione e ritmo del servizio.",
    weight: 1,
    tags: ["errori", "recupero", "servizio"],
  },
  {
    id: "errors_2",
    topic: "error_avoidance",
    title: "Mai promettere ciò che non si controlla",
    guidance:
      "In sala conviene promettere solo ciò che si può davvero mantenere. Dare tempi o rassicurazioni non solide per calmare il momento spesso crea un danno doppio dopo.",
    weight: 1,
    tags: ["affidabilità", "promesse", "controllo"],
  },
  {
    id: "closing_1",
    topic: "closing_attention",
    title: "Il finale del tavolo conta quanto l'inizio",
    guidance:
      "Ultima percezione, saluto, chiusura del conto e commiato lasciano un ricordo forte. Un servizio buono chiuso male perde valore; un finale curato consolida l'esperienza.",
    weight: 1,
    tags: ["finale", "conto", "saluto"],
  },
  {
    id: "closing_2",
    topic: "closing_attention",
    title: "L'ospite deve uscire sentendosi seguito fino all'ultimo",
    guidance:
      "Anche negli ultimi minuti serve attenzione vera. Il tavolo non va abbandonato quando ormai ha quasi finito. La qualità si vede molto nei dettagli di chiusura.",
    weight: 1,
    tags: ["commiato", "attenzione", "ospite"],
  },
];

function uniqueTopics(
  entries: HospitalityCanonEntry[],
): HospitalityCanonTopic[] {
  const seen = new Set<HospitalityCanonTopic>();
  const ordered: HospitalityCanonTopic[] = [];

  for (const entry of entries) {
    if (seen.has(entry.topic)) continue;
    seen.add(entry.topic);
    ordered.push(entry.topic);
  }

  return ordered;
}

function sortCanonEntries(
  entries: HospitalityCanonEntry[],
): HospitalityCanonEntry[] {
  return [...entries].sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    if (a.topic !== b.topic) return a.topic.localeCompare(b.topic, "it");
    return a.id.localeCompare(b.id, "it");
  });
}

function formatCanonEntry(entry: HospitalityCanonEntry): string {
  return `- ${entry.title}: ${entry.guidance}`;
}

export function getHospitalityCanonEntries(): HospitalityCanonEntry[] {
  return sortCanonEntries(HOSPITALITY_CANON_V1);
}

export function buildHospitalityCanonSummary(): HospitalityCanonSummary {
  const entries = getHospitalityCanonEntries();

  return {
    totalEntries: entries.length,
    topTopics: uniqueTopics(entries).slice(0, 5),
  };
}

export function buildHospitalityCanonText(options?: {
  maxEntries?: number;
  topicFilter?: HospitalityCanonTopic[];
}): string {
  const maxEntries = Math.max(1, options?.maxEntries ?? 10);
  const topicFilter = options?.topicFilter ?? null;

  const entries = getHospitalityCanonEntries().filter((entry) => {
    if (!topicFilter || topicFilter.length === 0) return true;
    return topicFilter.includes(entry.topic);
  });

  const selected = entries.slice(0, maxEntries);

  if (selected.length === 0) return "";

  return [
    "SAPERI STABILI DI OSPITALITÀ E SERVIZIO",
    "Usa questa base come mestiere di sala e regia del servizio.",
    "Non trattarla come normativa, non usarla contro il contesto reale del turno, e non farla dominare su ciò che sta accadendo adesso.",
    ...selected.map(formatCanonEntry),
  ].join("\n");
}

export function buildHospitalityCanonPromptBlock(options?: {
  maxEntries?: number;
  topicFilter?: HospitalityCanonTopic[];
}): HospitalityCanonPromptBlock | null {
  const text = buildHospitalityCanonText(options);

  if (!text.trim()) return null;

  return {
    summary: buildHospitalityCanonSummary(),
    text,
  };
}