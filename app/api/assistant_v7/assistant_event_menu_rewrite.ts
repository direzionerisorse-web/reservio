import type { AssistantAction } from "./1_core";
import { recordEventMenuOperationalMemory } from "@/lib/restaurant-files/event-menu-operational-memory.server";

type EventMenuRewriteVariant =
  | "customer"
  | "email"
  | "whatsapp"
  | "internal"
  | "printable";

type EventMenuRewriteReply = {
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type EventMenuRow = {
  id: string;
  restaurant_id: string;
  name: string | null;
  target: string | null;
  adult_price: number | string | null;
  child_price: number | string | null;
  notes: string | null;
  items: unknown;
  status: string | null;
  source: string | null;
  sort_order: number | string | null;
  updated_at: string | null;
};

type EventMenuForRewrite = {
  id: string;
  name: string;
  target: string;
  adultPrice: number;
  childPrice: number;
  notes: string;
  items: string[];
  source: string;
  updatedAt: string | null;
};

const EVENT_MENU_SELECT =
  "id,restaurant_id,name,target,adult_price,child_price,notes,items,status,source,sort_order,updated_at";

function compactText(value: unknown, max = 600) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1600)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s"']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeNumber(value: unknown, fallback = 0) {
  const n = Number(compactText(value).replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function formatEuro(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "da confermare";
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => {
    const normalized = normalizeText(signal);
    return normalized ? text.includes(normalized) : false;
  });
}

function normalizeItems(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => compactText(item, 220)).filter(Boolean).slice(0, 80);
  }

  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) => compactText(item, 220))
      .filter(Boolean)
      .slice(0, 80);
  }

  return [];
}

function normalizeMenu(row: EventMenuRow): EventMenuForRewrite | null {
  const id = compactText(row.id, 120);
  const name = compactText(row.name, 180);
  if (!id || !name) return null;

  return {
    id,
    name,
    target: compactText(row.target, 220) || "Evento su misura",
    adultPrice: safeNumber(row.adult_price),
    childPrice: safeNumber(row.child_price),
    notes: compactText(row.notes, 1000),
    items: normalizeItems(row.items),
    source: compactText(row.source, 80) || "admin",
    updatedAt: row.updated_at,
  };
}

function selectedMenuIdFromFlow(flowData?: Record<string, unknown> | null) {
  const direct = compactText(flowData?.selectedMenuId, 120);
  if (direct) return direct;

  const draft = flowData?.eventMenuQuoteDraft;
  if (draft && typeof draft === "object" && !Array.isArray(draft)) {
    return compactText((draft as Record<string, unknown>).menuId, 120);
  }

  return "";
}

function selectedMenuNameFromFlow(flowData?: Record<string, unknown> | null) {
  const direct = compactText(flowData?.selectedMenuName, 180);
  if (direct) return direct;

  const draft = flowData?.eventMenuQuoteDraft;
  if (draft && typeof draft === "object" && !Array.isArray(draft)) {
    return compactText((draft as Record<string, unknown>).menuName, 180);
  }

  return "";
}

function detectNumericChoice(message: string) {
  const raw = compactText(message, 20);
  if (!/^\d{1,2}$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

function rewriteCandidateIdsFromFlow(flowData?: Record<string, unknown> | null) {
  const raw = flowData?.eventMenuRewriteCandidates;
  if (!Array.isArray(raw)) return [];

  return raw
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return "";
      return compactText((item as Record<string, unknown>).id, 120);
    })
    .filter(Boolean)
    .slice(0, 8);
}

function variantFromFlow(
  flowData?: Record<string, unknown> | null,
): EventMenuRewriteVariant | null {
  const raw = compactText(flowData?.selectedRewriteVariant, 40);
  if (
    raw === "customer" ||
    raw === "email" ||
    raw === "whatsapp" ||
    raw === "internal" ||
    raw === "printable"
  ) {
    return raw;
  }
  return null;
}

function detectVariant(message: string): EventMenuRewriteVariant | null {
  const text = normalizeText(message);
  if (!text) return null;

  if (hasAny(text, ["whatsapp", "messaggio breve", "versione breve cliente"])) {
    return "whatsapp";
  }
  if (hasAny(text, ["email", "mail", "e mail"])) return "email";
  if (hasAny(text, ["interna", "interno", "staff", "sala", "cucina", "ordine di servizio"])) {
    return "internal";
  }
  if (hasAny(text, ["stampabile", "stampa", "da stampare", "pdf"])) {
    return "printable";
  }
  if (hasAny(text, ["cliente", "elegante", "proposta", "riscrivi", "riscrivilo", "riscrivila"])) {
    return "customer";
  }

  return null;
}

function shouldHandleRewrite(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
}) {
  const text = normalizeText(args.message);
  const numericChoice = detectNumericChoice(args.message);
  const isPreviousRewriteFlow =
    compactText(args.activeFlowData?.topic, 80) === "event_menu_rewrite";
  if (isPreviousRewriteFlow && numericChoice != null) return true;

  const activeMenu =
    compactText(args.activeFlowData?.topic, 80) === "event_menu_library" ||
    Boolean(selectedMenuIdFromFlow(args.activeFlowData));

  const rewriteSignal = hasAny(text, [
    "riscrivi",
    "riscrivilo",
    "riscrivila",
    "versione",
    "prepara testo",
    "testo cliente",
    "testo whatsapp",
    "testo email",
    "stampabile",
    "da stampare",
  ]);

  const eventScope = hasAny(text, [
    "menu",
    "menu evento",
    "preventivo",
    "proposta evento",
    "cliente",
    "whatsapp",
    "email",
  ]);

  return rewriteSignal && (eventScope || activeMenu);
}

function queryFromMessage(message: string) {
  const raw = compactText(message, 600);
  const quoted = raw.match(/["“”']([^"“”']{2,120})["“”']/)?.[1];
  if (quoted) return normalizeText(quoted);

  return normalizeText(raw)
    .replace(
      /\b(riscrivi|riscrivilo|riscrivila|prepara|testo|versione|cliente|whatsapp|email|mail|interna|interno|staff|sala|cucina|stampabile|stampa|pdf|per|un|una|il|lo|la|di|del|della|menu|evento|preventivo|proposta|elegante|breve)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function scoreMenu(menu: EventMenuForRewrite, query: string) {
  const q = normalizeText(query);
  if (!q) return 0;
  const name = normalizeText(menu.name);
  const target = normalizeText(menu.target);
  const notes = normalizeText(menu.notes);
  const haystack = `${name} ${target} ${notes}`;

  let score = 0;
  if (name === q) score += 100;
  if (name.includes(q)) score += 60;
  if (haystack.includes(q)) score += 24;

  for (const word of q.split(" ").filter((part) => part.length >= 3)) {
    if (name.includes(word)) score += 12;
    else if (target.includes(word)) score += 7;
    else if (notes.includes(word)) score += 3;
  }

  return score;
}

function pickMenu(args: {
  menus: EventMenuForRewrite[];
  query: string;
  activeMenuId: string;
}) {
  if (args.activeMenuId) {
    const active = args.menus.find((menu) => menu.id === args.activeMenuId);
    if (active) return { status: "matched" as const, menu: active, candidates: [active] };
  }

  const scored = args.menus
    .map((menu) => ({ menu, score: scoreMenu(menu, args.query) }))
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (!best || best.score < 7) {
    return {
      status: "not_found" as const,
      menu: null,
      candidates: args.menus.slice(0, 8),
    };
  }

  const tied = scored.filter((item) => item.score === best.score);
  if (tied.length > 1) {
    return {
      status: "ambiguous" as const,
      menu: null,
      candidates: tied.map((item) => item.menu).slice(0, 8),
    };
  }

  return {
    status: "matched" as const,
    menu: best.menu,
    candidates: scored.slice(0, 8).map((item) => item.menu),
  };
}

async function readEventMenus(args: {
  db: any;
  restaurantId: string;
}): Promise<EventMenuForRewrite[]> {
  const { data, error } = await args.db
    .from("restaurant_event_menus")
    .select(EVENT_MENU_SELECT)
    .eq("restaurant_id", args.restaurantId)
    .eq("status", "active")
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false })
    .limit(40);

  if (error) throw new Error(error.message || "restaurant_event_menus_read_failed");

  return (Array.isArray(data) ? data : [])
    .map((row) => normalizeMenu(row as EventMenuRow))
    .filter((menu): menu is EventMenuForRewrite => Boolean(menu));
}

function menuLines(menu: EventMenuForRewrite, max = 10) {
  return menu.items.slice(0, max).map((item) => `- ${item}`);
}

function buildCustomerText(menu: EventMenuForRewrite) {
  return [
    `Proposta ${menu.name}`,
    "",
    `Per ${menu.target.toLowerCase()} possiamo partire da questa base menu:`,
    "",
    ...menuLines(menu, 10),
    "",
    `Prezzo adulti: ${formatEuro(menu.adultPrice)}.`,
    menu.childPrice > 0 ? `Prezzo bambini: ${formatEuro(menu.childPrice)}.` : null,
    menu.notes ? `Nota: ${menu.notes}` : null,
    "",
    "Prima dell'invio definitivo confermiamo disponibilita, eventuali allergeni, servizio e condizioni.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function buildEmailText(menu: EventMenuForRewrite) {
  return [
    `Oggetto: Proposta menu - ${menu.name}`,
    "",
    "Buongiorno,",
    "",
    `le invio una prima proposta per ${menu.target.toLowerCase()}.`,
    "",
    ...menuLines(menu, 14),
    "",
    `Quota adulti: ${formatEuro(menu.adultPrice)}.`,
    menu.childPrice > 0 ? `Quota bambini: ${formatEuro(menu.childPrice)}.` : null,
    menu.notes ? `Note della proposta: ${menu.notes}` : null,
    "",
    "La proposta resta da confermare su disponibilita, allergeni, numero definitivo degli ospiti e condizioni di servizio.",
    "",
    "Resto a disposizione per adattarla alle vostre esigenze.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function buildWhatsAppText(menu: EventMenuForRewrite) {
  const firstItems = menu.items.slice(0, 6).join(", ");
  return [
    `Ciao, per ${menu.target.toLowerCase()} possiamo partire dal menu "${menu.name}".`,
    firstItems ? `Include: ${firstItems}.` : "",
    `Prezzo adulti: ${formatEuro(menu.adultPrice)}${
      menu.childPrice > 0 ? `, bambini: ${formatEuro(menu.childPrice)}` : ""
    }.`,
    "Prima di confermare controlliamo disponibilita, allergeni e condizioni finali.",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildInternalText(menu: EventMenuForRewrite) {
  return [
    `PROMEMORIA INTERNO - ${menu.name}`,
    "",
    `Uso: ${menu.target}`,
    `Prezzo adulti: ${formatEuro(menu.adultPrice)}`,
    menu.childPrice > 0 ? `Prezzo bambini: ${formatEuro(menu.childPrice)}` : null,
    "",
    "Portate da controllare:",
    ...menuLines(menu, 18),
    "",
    "Controlli prima di parlare con il cliente:",
    "- disponibilita data e spazi;",
    "- allergeni e modifiche menu;",
    "- numero ospiti definitivo;",
    "- condizioni di servizio e pagamento;",
    "- testo finale prima dell'invio.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function buildPrintableText(menu: EventMenuForRewrite) {
  return [
    menu.name.toUpperCase(),
    menu.target,
    "",
    ...menuLines(menu, 30).map((line) => line.replace(/^- /, "")),
    "",
    `Adulti: ${formatEuro(menu.adultPrice)}`,
    menu.childPrice > 0 ? `Bambini: ${formatEuro(menu.childPrice)}` : null,
    menu.notes ? "" : null,
    menu.notes || null,
    "",
    "Bozza da controllare: prezzo finale, allergeni, disponibilita e invio non sono confermati.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

function variantLabel(variant: EventMenuRewriteVariant) {
  switch (variant) {
    case "email":
      return "email";
    case "whatsapp":
      return "WhatsApp";
    case "internal":
      return "interna";
    case "printable":
      return "stampabile";
    case "customer":
    default:
      return "cliente";
  }
}

function rewriteText(menu: EventMenuForRewrite, variant: EventMenuRewriteVariant) {
  if (variant === "email") return buildEmailText(menu);
  if (variant === "whatsapp") return buildWhatsAppText(menu);
  if (variant === "internal") return buildInternalText(menu);
  if (variant === "printable") return buildPrintableText(menu);
  return buildCustomerText(menu);
}

function buildNoMatchAnswer(args: {
  query: string;
  menus: EventMenuForRewrite[];
}) {
  const candidates = args.menus.slice(0, 8);
  return [
    args.query
      ? `Non trovo un menu evento salvato con quel nome: **${args.query}**.`
      : "Non ho capito quale menu evento devo riscrivere.",
    "",
    candidates.length ? "Menu disponibili:" : "Non vedo ancora menu eventi salvati.",
    ...candidates.map((menu, index) => `${index + 1}. **${menu.name}**`),
    "",
    "Dimmi il nome del menu, oppure salvalo prima nei Menu Eventi dalla revisione file.",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildAmbiguousAnswer(candidates: EventMenuForRewrite[]) {
  return [
    "Ho trovato piu menu evento compatibili. Per non riscrivere quello sbagliato, dimmi quale usare.",
    "",
    ...candidates.map((menu, index) => `${index + 1}. **${menu.name}** - ${menu.target}`),
  ].join("\n");
}

export async function handleEventMenuRewriteReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db: any | null;
  restaurantId?: string | null;
}): Promise<EventMenuRewriteReply | null> {
  if (!shouldHandleRewrite({
    message: args.message,
    activeFlowData: args.activeFlowData,
  })) {
    return null;
  }

  const variant =
    detectVariant(args.message) ||
    variantFromFlow(args.activeFlowData) ||
    "customer";
  const restaurantId = compactText(args.restaurantId, 120);

  if (!restaurantId) {
    return {
      answer:
        "Per riscrivere un menu evento devo prima sapere su quale ristorante stiamo lavorando.",
      action: { type: "none" },
      flowData: {
        topic: "event_menu_rewrite",
        eventMenuRewriteStep: 1,
        writeApplied: false,
        externalSendApplied: false,
      },
      meta: {
        eventMenuRewrite: {
          attempted: true,
          ok: false,
          reason: "missing_restaurant_id",
        },
      },
    };
  }

  if (!args.db) {
    return {
      answer:
        "Non riscrivo un menu evento se non riesco a leggere la libreria in modo sicuro. Non ho preparato testi e non ho inviato nulla.",
      action: { type: "none" },
      flowData: {
        topic: "event_menu_rewrite",
        eventMenuRewriteStep: 1,
        writeApplied: false,
        externalSendApplied: false,
      },
      meta: {
        eventMenuRewrite: {
          attempted: true,
          ok: false,
          reason: "missing_db",
        },
      },
    };
  }

  try {
    const menus = await readEventMenus({
      db: args.db,
      restaurantId,
    });
    const numericChoice = detectNumericChoice(args.message);
    const previousCandidateIds = rewriteCandidateIdsFromFlow(args.activeFlowData);
    const chosenCandidateId =
      numericChoice != null ? previousCandidateIds[numericChoice - 1] || "" : "";
    const activeMenuId = selectedMenuIdFromFlow(args.activeFlowData);
    const flowName = selectedMenuNameFromFlow(args.activeFlowData);
    const query = queryFromMessage(args.message) || normalizeText(flowName);
    const match = pickMenu({
      menus,
      query,
      activeMenuId: chosenCandidateId || activeMenuId,
    });

    if (match.status === "ambiguous") {
      return {
        answer: buildAmbiguousAnswer(match.candidates),
        action: { type: "none" },
        flowData: {
          topic: "event_menu_rewrite",
          eventMenuRewriteStep: 1,
          requestedMenuName: query,
          selectedRewriteVariant: variant,
          eventMenuRewriteCandidates: match.candidates.map((menu) => ({
            id: menu.id,
            name: menu.name,
            target: menu.target,
          })),
          writeApplied: false,
          externalSendApplied: false,
        },
        meta: {
          eventMenuRewrite: {
            attempted: true,
            ok: true,
            status: "ambiguous",
            variant,
            candidateCount: match.candidates.length,
          },
        },
      };
    }

    if (!match.menu) {
      return {
        answer: buildNoMatchAnswer({
          query,
          menus,
        }),
        action: { type: "navigate", target: "/admin/events/menus" },
        flowData: {
          topic: "event_menu_rewrite",
          eventMenuRewriteStep: 1,
          requestedMenuName: query,
          selectedRewriteVariant: variant,
          writeApplied: false,
          externalSendApplied: false,
        },
        meta: {
          eventMenuRewrite: {
            attempted: true,
            ok: true,
            status: "not_found",
            variant,
            menuCount: menus.length,
          },
        },
      };
    }

    const rewritten = rewriteText(match.menu, variant);
    const rewriteMemory = await recordEventMenuOperationalMemory({
      db: args.db,
      restaurantId,
      kind: "event_menu_rewrite_preference",
      title: `Riscrittura ${variantLabel(variant)} per ${match.menu.name}`,
      summary: `Preparata versione ${variantLabel(variant)} da menu evento salvato.`,
      details:
        "Bozza interna non inviata; prezzo, disponibilita, allergeni e invio esterno restano da confermare.",
      entityType: "restaurant_event_menu",
      entityId: match.menu.id,
      entityLabel: match.menu.name,
      source: "nora_event_menu_rewrite",
      dedupParts: [variant, match.menu.updatedAt || match.menu.source || "current"],
      evidence: {
        variant,
        itemCount: match.menu.items.length,
        writeApplied: false,
        externalSendApplied: false,
      },
      importance: variant === "internal" ? 3 : 2,
      confidence: 0.7,
    });
    const answer = [
      `Ho preparato la versione ${variantLabel(variant)} di **${match.menu.name}**.`,
      "",
      rewritten,
      "",
      "Nota: e una bozza pronta da copiare o rifinire. Non ho inviato WhatsApp/email, non ho creato preventivi ufficiali e non ho confermato prezzo, allergeni o disponibilita.",
    ].join("\n");

    return {
      answer,
      action: { type: "none" },
      flowData: {
        topic: "event_menu_rewrite",
        eventMenuRewriteStep: 2,
        selectedMenuId: match.menu.id,
        selectedMenuName: match.menu.name,
        selectedRewriteVariant: variant,
        eventMenuRewriteDraft: {
          menuId: match.menu.id,
          menuName: match.menu.name,
          variant,
          source: "restaurant_event_menus",
          text: rewritten,
          writeApplied: false,
          externalSendApplied: false,
          operationalMemory: rewriteMemory,
          requiresConfirmation: [
            "prezzo finale",
            "disponibilita",
            "allergeni",
            "invio esterno",
          ],
        },
        writeApplied: false,
        externalSendApplied: false,
      },
      meta: {
        eventMenuRewrite: {
          attempted: true,
          ok: true,
          status: "rewritten",
          variant,
          selectedMenuId: match.menu.id,
          itemCount: match.menu.items.length,
          writeApplied: false,
          externalSendApplied: false,
          operationalMemory: rewriteMemory,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "event_menu_rewrite_failed";
    console.warn("[nora event menu rewrite] failed", message);

    return {
      answer:
        "Non riesco a riscrivere il menu evento in modo sicuro adesso. Non ho preparato testi, non ho salvato nulla e non ho inviato messaggi.",
      action: { type: "none" },
      flowData: {
        topic: "event_menu_rewrite",
        eventMenuRewriteStep: 1,
        writeApplied: false,
        externalSendApplied: false,
      },
      meta: {
        eventMenuRewrite: {
          attempted: true,
          ok: false,
          reason: "read_failed",
        },
      },
    };
  }
}
