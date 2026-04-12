import type { LightOperationalFlowType } from "./assistant_light_operational_flow";

export type NoraClarificationRegressionCase = {
  id: string;
  activeFlowType: LightOperationalFlowType;
  consumedKind: string;
  userFollowUp: string;
  expectedFocus: string;
  mustAvoid: string[];
};

export const NORA_CLARIFICATION_REGRESSION_CASES: NoraClarificationRegressionCase[] =
  [
    {
      id: "staff_planning_service_moment",
      activeFlowType: "staff_planning",
      consumedKind: "staff_planning_service_moment_agenda_consumed",
      userFollowUp: "cena",
      expectedFocus: "proseguire sulla copertura staff del servizio cena, senza tornare generica",
      mustAvoid: ["manuale", "docs", "spiegazione piatta"],
    },
    {
      id: "staff_planning_department",
      activeFlowType: "staff_planning",
      consumedKind: "expected_department_matched",
      userFollowUp: "solo sala",
      expectedFocus: "restringere la proposta sul reparto sala e sul prossimo passo operativo",
      mustAvoid: ["tutta la squadra", "risposta astratta", "teoria sui turni"],
    },
    {
      id: "staff_planning_timeframe",
      activeFlowType: "staff_planning",
      consumedKind: "staff_planning_timeframe_agenda_consumed",
      userFollowUp: "domani",
      expectedFocus: "ancorare il ragionamento al giorno chiarito e chiudere la base squadra",
      mustAvoid: ["periodo indefinito", "serve capire meglio", "docs"],
    },
    {
      id: "service_orders_scope",
      activeFlowType: "service_orders_operational_support",
      consumedKind: "expected_generic_scope_matched",
      userFollowUp: "solo bar",
      expectedFocus: "restare sugli ordini di servizio del bar e sulla prossima azione concreta",
      mustAvoid: ["panoramica generica", "manuale", "cambio dominio"],
    },
    {
      id: "event_support_scope",
      activeFlowType: "event_operational_support",
      consumedKind: "expected_generic_scope_matched",
      userFollowUp: "solo aperitivo",
      expectedFocus: "restare sull'evento aperto e sul blocco aperitivo",
      mustAvoid: ["risposta generica eventi", "docs", "nuovo task scollegato"],
    },
    {
      id: "event_support_quote_scope",
      activeFlowType: "event_operational_support",
      consumedKind: "expected_event_scope_matched",
      userFollowUp: "preventivo",
      expectedFocus: "restare sul preventivo evento e chiudere il prossimo passo utile verso il cliente",
      mustAvoid: ["risposta generica eventi", "docs", "nuovo task scollegato"],
    },
    {
      id: "generic_operational_scope",
      activeFlowType: "generic_operational_support",
      consumedKind: "expected_generic_scope_matched",
      userFollowUp: "solo stasera",
      expectedFocus: "restare sul tema operativo vivo e stringere il prossimo passo utile su stasera",
      mustAvoid: ["risposta vaga", "partire da zero", "spiegazione non operativa"],
    },
    {
      id: "generic_operational_department_like",
      activeFlowType: "generic_operational_support",
      consumedKind: "expected_department_matched",
      userFollowUp: "solo bar",
      expectedFocus: "restare sul filo operativo aperto e stringere il passo utile sul bar",
      mustAvoid: ["risposta panoramica", "manuale", "ritorno generico alla pagina"],
    },
    {
      id: "generic_operational_timeframe_like",
      activeFlowType: "generic_operational_support",
      consumedKind: "expected_timeframe_matched",
      userFollowUp: "domani sera",
      expectedFocus: "ancorare il follow-up al momento chiarito e proporre il prossimo passo concreto",
      mustAvoid: ["serve capire meglio", "spiegazione larga", "docs"],
    },
    {
      id: "generic_operational_reservation_followup",
      activeFlowType: "generic_operational_support",
      consumedKind: "reservation_management_timeframe_agenda_consumed",
      userFollowUp: "solo cena",
      expectedFocus: "restare sulle prenotazioni operative gia aperte e stringere il blocco sul servizio cena",
      mustAvoid: ["nuova prenotazione da zero", "panoramica generica", "manuale"],
    },
    {
      id: "generic_operational_tables_followup",
      activeFlowType: "generic_operational_support",
      consumedKind: "table_management_execution_agenda_consumed",
      userFollowUp: "ok vai",
      expectedFocus: "restare su sala e tavoli e portare avanti la mappa tavoli senza cambiare fronte",
      mustAvoid: ["setup largo", "prenotazioni generiche", "docs"],
    },
  ];
