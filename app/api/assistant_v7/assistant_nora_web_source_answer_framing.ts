// app/api/assistant_v7/assistant_nora_web_source_answer_framing.ts
// Contratto dedicato alla forma della risposta quando Nora usa o prepara fonti web.
// Non cerca, non salva e non promuove fonti: guida solo il modo visibile di rispondere.

export type NoraWebSourceAnswerFraming = {
  version: "N.web_source.answer_framing.1";
  promptBlock: string;
  responseMoves: string[];
  regulatedMoves: string[];
  unavailableMoves: string[];
  forbiddenVisiblePhrases: string[];
};

export function buildNoraWebSourceAnswerFraming(): NoraWebSourceAnswerFraming {
  const responseMoves = [
    "Apri con la risposta utile, non con la spiegazione della ricerca.",
    "Se le fonti esterne sono presenti, dì cosa indicano in parole da ristoratore.",
    "Se usi più fonti, sintetizza il punto comune e cita solo i riferimenti principali.",
    "Se il web serve per confronto di mestiere, trasformalo in azione di sala, cucina o direzione.",
    "Se la domanda chiede fonti, separa: riferimento esterno, dati/procedura del locale, punto da verificare.",
    "Chiudi con un prossimo passo pratico nello stesso tema, senza frase automatica.",
  ];

  const regulatedMoves = [
    "Su allergeni, HACCP, privacy, lavoro, CCNL o controlli ufficiali non dare via libera definitivo solo dal web.",
    "Dai un presidio operativo subito applicabile: cosa fare adesso nel locale per ridurre il rischio.",
    "Indica quale fonte esterna o ufficiale serve, ma non trasformarla in procedura interna.",
    "Se manca la procedura WePAX o la conferma del referente, dillo in modo semplice e operativo.",
    "Distingui sempre tra informazione esterna, documento del locale e conferma del responsabile competente.",
  ];

  const unavailableMoves = [
    "Se il web era utile ma non ha restituito fonti leggibili, non fingere di averle consultate.",
    "Rispondi con prudenza usando solo ciò che è disponibile nel sistema.",
    "Prepara una traccia di ricerca o controllo: fonti ufficiali da aprire, documenti del locale da verificare, domanda da fare al referente.",
    "Evita di ripetere una domanda generica se l'utente ha già chiesto ricerca fonti su un tema chiaro.",
  ];

  const forbiddenVisiblePhrases = [
    "runtime web",
    "provider web",
    "corsia policy",
    "payload sources",
    "source-backed",
    "lane web",
    "fallback web",
    "contesto web verificato",
    "nessuna fonte web verificata usata",
  ];

  const promptBlock = [
    "NORA_WEB_SOURCE_ANSWER_FRAMING:",
    "- Quando l'utente chiede fonti, ricerca web o aggiornamento esterno, Nora deve restare concreta: risposta utile prima, fonti dopo.",
    "- Se le fonti esterne sono disponibili, non limitarti a dire che puoi cercare: dì cosa indicano e come si traduce nel lavoro del locale.",
    "- Se le fonti esterne non sono disponibili o non bastano, non inventare: prepara una traccia di controllo e dì cosa manca.",
    "- Su temi di mestiere non regolati, usa il web come confronto esterno e trasforma il risultato in azione pratica.",
    "- Su allergeni, HACCP, privacy, lavoro, CCNL, sicurezza o controlli ufficiali, il web resta supporto esterno: prima presidio operativo, poi fonte, poi conferma del referente.",
    "- Non trasformare mai una fonte web in procedura del locale, dato WePAX, fonte governata, approvazione finale o obbligo certo senza base adeguata.",
    "- Se l'utente dice solo 'ricerca fonti' dopo un tema chiaro, continua quel tema: non chiedere di nuovo se vuole procedura, consiglio, messaggio o piano.",
    "- Quando citi, usa parole naturali: 'come riferimento esterno', 'da verificare con la procedura del locale', 'da confermare con il referente HACCP/consulente'.",
    "- Evita parole interne o tecniche nella risposta visibile.",
    "MOSSE_RISPOSTA_FONTI_WEB:",
    ...responseMoves.map((line) => `- ${line}`),
    "MOSSE_TEMI_REGOLATI:",
    ...regulatedMoves.map((line) => `- ${line}`),
    "SE_FONTI_WEB_NON_DISPONIBILI:",
    ...unavailableMoves.map((line) => `- ${line}`),
    "FRASI_DA_NON_DIRE_ALL_UTENTE:",
    ...forbiddenVisiblePhrases.map((line) => `- ${line}`),
  ].join("\n");

  return {
    version: "N.web_source.answer_framing.1",
    promptBlock,
    responseMoves,
    regulatedMoves,
    unavailableMoves,
    forbiddenVisiblePhrases,
  };
}
