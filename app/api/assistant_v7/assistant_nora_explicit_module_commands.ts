import type { AssistantAction } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraExplicitModuleNavigationTargetKey =
  | "today"
  | "live"
  | "tables"
  | "service"
  | "events"
  | "customers"
  | "staff"
  | "haccp"
  | "menu"
  | "reorders"
  | "knowledge";

export type NoraExplicitModuleCommand =
  | {
      kind: "navigation";
      targetKey: NoraExplicitModuleNavigationTargetKey;
      target: string;
      answer: string;
      action: AssistantAction;
    }
  | {
      kind: "reservation_no_show";
      answer: string;
      action: AssistantAction;
    }
  | {
      kind: "staff_presence";
      answer: string;
      action: AssistantAction;
    };

function normalizeExplicitCommandText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isMobileContext(uiContext?: AssistantUiContext | null) {
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const source = String(uiContext?.source || "").trim().toLowerCase();
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();

  return (
    pageKey === "mobile_nora" ||
    source === "mobile_nora" ||
    (moduleKey === "mobile" && pathname.includes("/admin/mobile"))
  );
}

function moduleTarget(targetKey: NoraExplicitModuleNavigationTargetKey, mobile: boolean) {
  const mobileTargets: Record<NoraExplicitModuleNavigationTargetKey, string> = {
    today: "/admin/mobile/today",
    live: "/admin/mobile/live",
    tables: "/admin/mobile/tables",
    service: "/admin/mobile/service",
    events: "/admin/mobile/events",
    customers: "/admin/mobile/customers",
    staff: "/admin/mobile/staff",
    haccp: "/admin/mobile/haccp",
    menu: "/admin/mobile/menu",
    reorders: "/admin/mobile/reorders",
    knowledge: "/admin/mobile/knowledge",
  };
  const adminTargets: Record<NoraExplicitModuleNavigationTargetKey, string> = {
    today: "/admin/reservations/manage",
    live: "/admin/cockpit-live",
    tables: "/admin/tables",
    service: "/admin/service",
    events: "/admin/events/manage",
    customers: "/admin/customers",
    staff: "/admin/staff",
    haccp: "/admin/haccp",
    menu: "/admin/menu",
    reorders: "/admin/reorders",
    knowledge: "/admin/knowledge",
  };

  return mobile ? mobileTargets[targetKey] : adminTargets[targetKey];
}

function navigationLabel(targetKey: NoraExplicitModuleNavigationTargetKey) {
  const labels: Record<NoraExplicitModuleNavigationTargetKey, string> = {
    today: "Oggi",
    live: "Sala live",
    tables: "Tavoli",
    service: "Servizio",
    events: "Eventi",
    customers: "Clienti",
    staff: "Staff",
    haccp: "HACCP",
    menu: "Menu",
    reorders: "Riordini",
    knowledge: "Conoscenza del locale",
  };
  return labels[targetKey];
}

function readNavigationTargetKey(text: string): NoraExplicitModuleNavigationTargetKey | null {
  const hasNavigationVerb =
    /\b(apri|aprimi|vai|vado|portami|entra|mostra|mostrami|fammi vedere)\b/u.test(text);
  if (!hasNavigationVerb) return null;

  if (/\b(clienti|rubrica|anagrafica clienti)\b/u.test(text)) return "customers";
  if (/\b(eventi|feste|preventivi)\b/u.test(text)) return "events";
  if (/\b(tavoli|tavolo|mappa tavoli|sala tavoli)\b/u.test(text)) return "tables";
  if (/\b(sala live|live|cockpit)\b/u.test(text)) return "live";
  if (/\b(oggi|prenotazioni|check in|check-in|arrivi)\b/u.test(text)) return "today";
  if (/\b(servizio|apertura|chiusura)\b/u.test(text)) return "service";
  if (/\b(staff|turni|personale|squadra)\b/u.test(text)) return "staff";
  if (/\b(haccp|temperature|controlli)\b/u.test(text)) return "haccp";
  if (/\b(menu|carta|archivio piatti)\b/u.test(text)) return "menu";
  if (/\b(riordini|magazzino|scorte)\b/u.test(text)) return "reorders";
  if (/\b(conoscenza|memoria|manuale)\b/u.test(text)) return "knowledge";

  return null;
}

export function isExplicitNoShowCommand(message: string) {
  const text = normalizeExplicitCommandText(message);
  return /\b(segna|marca|metti|chiudi|registra)\b.{0,30}\b(no show|no-show|noshow)\b/u.test(text);
}

export function isExplicitStaffPresenceCommand(message: string) {
  const text = normalizeExplicitCommandText(message);
  return (
    /\b(presente|presenza)\b/u.test(text) &&
    /\b(segna|segni|segnami|aggiungi|metti|registra)\b/u.test(text) &&
    /\b(oggi|domani|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|dalle|alle)\b/u.test(
      text,
    )
  );
}

export function buildExplicitModuleNavigationCommand(args: {
  message: string;
  uiContext?: AssistantUiContext | null;
}): Extract<NoraExplicitModuleCommand, { kind: "navigation" }> | null {
  const text = normalizeExplicitCommandText(args.message);
  const targetKey = readNavigationTargetKey(text);
  if (!targetKey) return null;

  const target = moduleTarget(targetKey, isMobileContext(args.uiContext));
  const label = navigationLabel(targetKey);

  return {
    kind: "navigation",
    targetKey,
    target,
    answer: `Ti porto su ${label}.`,
    action: {
      type: "navigate",
      target,
    },
  };
}

export function classifyExplicitModuleCommand(args: {
  message: string;
  uiContext?: AssistantUiContext | null;
}): NoraExplicitModuleCommand | null {
  const mobile = isMobileContext(args.uiContext);

  if (isExplicitNoShowCommand(args.message)) {
    return {
      kind: "reservation_no_show",
      answer:
        "Ho capito: no-show da gestire. Ti porto su Oggi: scegli la prenotazione giusta e conferma il no-show dalla scheda.",
      action: {
        type: "navigate",
        target: moduleTarget("today", mobile),
      },
    };
  }
  if (isExplicitStaffPresenceCommand(args.message)) {
    return {
      kind: "staff_presence",
      answer:
        "Ho capito: presenza staff. Ti porto su Staff per agganciarla al turno corretto.",
      action: {
        type: "navigate",
        target: moduleTarget("staff", mobile),
      },
    };
  }
  return buildExplicitModuleNavigationCommand(args);
}