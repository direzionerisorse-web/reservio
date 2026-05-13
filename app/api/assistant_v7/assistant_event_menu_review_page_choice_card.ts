import type {
  EventMenuReviewPagePayload,
} from "../../../lib/restaurant-files/build-event-menu-review-page-payload.server";
import {
  buildEventMenuReviewPageHref,
  buildEventMenuReviewPageOpenInstruction,
} from "../../../lib/restaurant-files/build-event-menu-review-page-payload.server";
import type {
  ExcelEventMenuSplitResult,
} from "../../../lib/restaurant-files/split-excel-event-menus.server";
import {
  buildAssistantChoiceCard,
  type AssistantChoiceCard,
} from "./assistant_choice_card";

export type EventMenuReviewPageChoiceCardResult = {
  card: AssistantChoiceCard | null;
  meta: {
    source: "event_menu_review_page";
    href: string;
    localStorageKey: string;
    localStorageValue: string;
    groupsCount: number;
    recommendedCount: number;
    primaryAction: string;
  };
};

type BuildEventMenuReviewPageChoiceCardInput = {
  payload: EventMenuReviewPagePayload;
  splitResult?: ExcelEventMenuSplitResult | null;
};

function compactText(value: unknown, max = 220): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function shouldPreferLargeReview(args: {
  payload: EventMenuReviewPagePayload;
  splitResult?: ExcelEventMenuSplitResult | null;
}) {
  if (args.payload.candidates.length > 1) return true;
  if (args.payload.strategy === "separate_menus") return true;
  if (args.payload.strategy === "choose_menus") return true;

  const split = args.splitResult ?? null;
  if (!split) return false;

  if (split.ui.groupsCount > 1) return true;
  if (split.ui.recommendedCount > 1) return true;

  return false;
}

function buildSubtitle(args: {
  payload: EventMenuReviewPagePayload;
  splitResult?: ExcelEventMenuSplitResult | null;
}) {
  if (args.payload.destination === "restaurant_menu") {
    return "Sembra una carta del locale. Aprila nel Menu del Locale per controllare voci, prezzi e tipo carta.";
  }

  const candidates = args.payload.candidates.length;
  const recommended =
    args.splitResult?.ui.recommendedCount ??
    args.payload.candidates.filter((candidate) => candidate.recommended).length;

  if (candidates > 1) {
    return `Ho trovato ${candidates} bozze dal file. Meglio controllarle in una schermata ampia prima di salvare.`;
  }

  if (recommended > 1) {
    return `Ci sono ${recommended} bozze consigliate: apriamo la revisione grande e scegliamo con calma.`;
  }

  return "Apri una schermata più comoda per controllare il file prima di salvare.";
}

function buildReviewQuickReply(payload: EventMenuReviewPagePayload) {
  const candidates = payload.candidates.length;
  const fileName = compactText(payload.fileName, 120);

  if (payload.destination === "restaurant_menu") {
    return `apri revisione menu del locale per ${fileName}`;
  }

  if (candidates > 1) {
    return `apri revisione grande per ${candidates} bozze da ${fileName}`;
  }

  return `apri revisione grande per ${fileName}`;
}

export function buildEventMenuReviewPageChoiceCard(
  input: BuildEventMenuReviewPageChoiceCardInput,
): EventMenuReviewPageChoiceCardResult {
  const instruction = buildEventMenuReviewPageOpenInstruction(input.payload);
  const href = buildEventMenuReviewPageHref(input.payload);
  const isRestaurantMenu = input.payload.destination === "restaurant_menu";

  const recommendedCount = input.payload.candidates.filter(
    (candidate) => candidate.recommended,
  ).length;

  const groupsCount =
    input.splitResult?.ui.groupsCount ?? input.payload.candidates.length;

  const preferLargeReview = shouldPreferLargeReview({
    payload: input.payload,
    splitResult: input.splitResult ?? null,
  });

  const card = buildAssistantChoiceCard({
    title: isRestaurantMenu
      ? "Apriamo il Menu del Locale?"
      : preferLargeReview
        ? "Apriamo la revisione grande?"
        : "Vuoi controllarlo in una schermata ampia?",
    subtitle: buildSubtitle({
      payload: input.payload,
      splitResult: input.splitResult ?? null,
    }),
    options: [
      {
        label: isRestaurantMenu ? "Apri Menu del Locale" : "Apri revisione grande",
        subtitle: isRestaurantMenu
          ? "Controlla sezioni, voci e prezzi senza salvarli nei menu eventi."
          : "Vedi bozze, prezzi, portate e punti mancanti in una schermata ampia.",
        badge: isRestaurantMenu ? "Menu" : "Excel",
        target: href,
        quickReply: buildReviewQuickReply(input.payload),
        actionLabel: "Apri",
        tone: "positive",
      },
      {
        label: "Fammi scegliere in chat",
        subtitle:
          "Restiamo qui e ti elenco le opzioni principali senza aprire la pagina.",
        badge: "Chat",
        quickReply: "fammi scegliere qui in chat",
        actionLabel: "Scegli qui",
        tone: "default",
      },
      {
        label: "Tieni solo come listino",
        subtitle:
          "Non creo menu: lo considero materiale prezzi da rivedere più avanti.",
        badge: "Listino",
        quickReply: "tieni questo file solo come listino",
        actionLabel: "Tieni listino",
        tone: "default",
      },
      {
        label: "Annulla",
        subtitle:
          "Chiude questa importazione. Non viene salvato nulla.",
        badge: "Stop",
        quickReply: "annulla questa importazione",
        actionLabel: "Annulla",
        tone: "danger",
      },
    ],
  });

  return {
    card,
    meta: {
      source: "event_menu_review_page",
      href: instruction.href,
      localStorageKey: instruction.localStorageKey,
      localStorageValue: instruction.localStorageValue,
      groupsCount,
      recommendedCount,
      primaryAction: input.payload.primaryAction,
    },
  };
}

export function buildEventMenuReviewPageChoiceMeta(input: {
  payload: EventMenuReviewPagePayload;
  splitResult?: ExcelEventMenuSplitResult | null;
}) {
  const result = buildEventMenuReviewPageChoiceCard({
    payload: input.payload,
    splitResult: input.splitResult ?? null,
  });

  return {
    assistantChoiceCard: result.card,
    eventMenuReviewPage: result.meta,
  };
}
