import type {
  EventMenuImportReview,
  EventMenuImportSuggestedAction,
} from "../../../lib/restaurant-files/build-event-menu-import-review.server";
import type { ExtractedEventMenuDraft } from "../../../lib/restaurant-files/extract-event-menu-draft.server";
import {
  buildAssistantChoiceCard,
  type AssistantChoiceCard,
  type AssistantChoiceCardOption,
  type AssistantChoiceCardTone,
} from "./assistant_choice_card";

type EventMenuImportChoiceCardContext = {
  draft?: ExtractedEventMenuDraft | null;
  review: EventMenuImportReview;
  menuId?: string | null;
  inquiryId?: string | null;
};

type EventMenuImportChoiceCardResult = {
  card: AssistantChoiceCard | null;
  meta: {
    source: "event_menu_import";
    hasDraft: boolean;
    actions: EventMenuImportSuggestedAction[];
    draftName: string | null;
    sourceFileName: string | null;
  };
};

type ActionPresentation = {
  label: string;
  subtitle: string;
  badge: string;
  actionLabel: string;
  quickReply: string;
  target?: string;
  tone?: AssistantChoiceCardTone;
};

function compactText(value: unknown, max = 220): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function hasAction(
  actions: EventMenuImportSuggestedAction[],
  action: EventMenuImportSuggestedAction,
): boolean {
  return actions.includes(action);
}

function buildMenuLibraryTarget(menuId?: string | null): string {
  const id = compactText(menuId, 120);
  if (!id) return "/admin/events/menus";

  const params = new URLSearchParams();
  params.set("menuId", id);

  return `/admin/events/menus?${params.toString()}`;
}

function buildMenuBuilderTarget(args: {
  draft?: ExtractedEventMenuDraft | null;
  inquiryId?: string | null;
}) {
  const params = new URLSearchParams();
  const draft = args.draft ?? null;
  const inquiryId = compactText(args.inquiryId, 120);

  params.set("mode", "custom");

  if (inquiryId) params.set("inquiryId", inquiryId);

  if (draft) {
    params.set("menuName", draft.name);
    params.set("menuNotes", draft.notes);
    params.set("adultPrice", String(Math.max(0, draft.adultPrice)));
    params.set("childPrice", String(Math.max(0, draft.childPrice)));
    params.set("adults", String(Math.max(0, draft.sampleAdults)));
    params.set("children", String(Math.max(0, draft.sampleChildren)));
    params.set("items", draft.items.join("\n"));
  }

  const query = params.toString();

  return `/admin/events/menus/builder${query ? `?${query}` : ""}`;
}

function draftLabel(draft?: ExtractedEventMenuDraft | null): string {
  const name = compactText(draft?.name, 120);
  return name || "Bozza menu eventi";
}

function draftSubtitle(draft?: ExtractedEventMenuDraft | null): string {
  if (!draft) {
    return "Ho preparato le prossime azioni possibili sul file letto.";
  }

  const parts = [
    compactText(draft.target, 80),
    draft.adultPrice > 0 ? `adulto ${draft.adultPrice} €` : "",
    draft.childPrice > 0 ? `bambino ${draft.childPrice} €` : "",
    draft.missingFields.length ? `${draft.missingFields.length} punto/i da completare` : "",
  ].filter(Boolean);

  return parts.join(" · ") || "Bozza pronta da rivedere prima del salvataggio.";
}

function buildActionPresentation(args: {
  action: EventMenuImportSuggestedAction;
  draft?: ExtractedEventMenuDraft | null;
  menuId?: string | null;
  inquiryId?: string | null;
}): ActionPresentation {
  const draft = args.draft ?? null;
  const name = draftLabel(draft);

  switch (args.action) {
    case "save_to_event_menus":
      return {
        label: "Salva nei menu eventi",
        subtitle: `${name} diventa una base riutilizzabile per i prossimi preventivi.`,
        badge: "Libreria",
        actionLabel: "Salva",
        quickReply: `salva "${name}" nei menu eventi`,
        target: buildMenuLibraryTarget(args.menuId),
        tone: "positive",
      };

    case "edit_before_save":
      return {
        label: "Modifica prima di salvare",
        subtitle:
          draft?.missingFields.length
            ? `Completa prima ${draft.missingFields.slice(0, 3).join(", ")}.`
            : "Rivedi nome, prezzi, portate e condizioni prima di fissarlo.",
        badge: "Revisione",
        actionLabel: "Modifica",
        quickReply: `modifica la bozza "${name}" prima di salvarla`,
        tone: "positive",
      };

    case "rewrite_for_customer":
      return {
        label: "Riscrivilo per il cliente",
        subtitle:
          "Lo trasformo in una proposta elegante, chiara e pronta da inviare.",
        badge: "Cliente",
        actionLabel: "Riscrivi",
        quickReply: `riscrivi "${name}" in versione elegante per il cliente`,
        tone: "positive",
      };

    case "use_for_quote":
      return {
        label: "Usa per un preventivo",
        subtitle:
          "Porta questa bozza nel builder: prezzo, allergeni e invio restano da confermare.",
        badge: "Preventivo",
        actionLabel: "Usa",
        quickReply: `usa "${name}" per un preventivo evento`,
        target: buildMenuBuilderTarget({
          draft,
          inquiryId: args.inquiryId,
        }),
        tone: "positive",
      };

    case "whatsapp_version":
      return {
        label: "Versione WhatsApp",
        subtitle:
          "Creo un testo breve, ordinato e leggibile da mandare al cliente.",
        badge: "WhatsApp",
        actionLabel: "Prepara",
        quickReply: `prepara una versione WhatsApp di "${name}"`,
        tone: "default",
      };

    case "split_into_multiple_menus":
      return {
        label: "Dividi in più menu",
        subtitle:
          "Utile se l’Excel contiene pacchetti, formule o listini separati.",
        badge: "Excel",
        actionLabel: "Dividi",
        quickReply: `dividi "${name}" in più menu separati`,
        tone: "positive",
      };

    case "summary_only":
      return {
        label: "Fammi solo un riassunto",
        subtitle:
          "Riepilogo il contenuto senza salvare, modificare o creare preventivi.",
        badge: "Riepilogo",
        actionLabel: "Riassumi",
        quickReply: "fammi solo un riassunto del file",
        tone: "default",
      };

    case "cancel":
      return {
        label: "Annulla",
        subtitle:
          "Chiude questa bozza e non salva nulla nella libreria eventi.",
        badge: "Stop",
        actionLabel: "Annulla",
        quickReply: "annulla questa importazione",
        tone: "danger",
      };
  }
}

function prioritizeActions(args: {
  review: EventMenuImportReview;
  draft?: ExtractedEventMenuDraft | null;
}): EventMenuImportSuggestedAction[] {
  const incoming = args.review.suggestedActions;
  const ordered: EventMenuImportSuggestedAction[] = [];

  if (hasAction(incoming, "split_into_multiple_menus")) {
    ordered.push("split_into_multiple_menus");
  }

  if (hasAction(incoming, "edit_before_save")) {
    ordered.push("edit_before_save");
  }

  if (hasAction(incoming, "save_to_event_menus")) {
    ordered.push("save_to_event_menus");
  }

  if (hasAction(incoming, "rewrite_for_customer")) {
    ordered.push("rewrite_for_customer");
  }

  if (hasAction(incoming, "use_for_quote")) {
    ordered.push("use_for_quote");
  }

  if (hasAction(incoming, "whatsapp_version")) {
    ordered.push("whatsapp_version");
  }

  if (hasAction(incoming, "summary_only")) {
    ordered.push("summary_only");
  }

  if (hasAction(incoming, "cancel")) {
    ordered.push("cancel");
  }

  const seen = new Set<EventMenuImportSuggestedAction>();

  return ordered
    .filter((action) => {
      if (seen.has(action)) return false;
      seen.add(action);
      return true;
    })
    .slice(0, 8);
}

function buildCardTitle(args: {
  review: EventMenuImportReview;
  draft?: ExtractedEventMenuDraft | null;
}): string {
  if (!args.review.ok) return "Come vuoi procedere con questo file?";

  if (args.draft?.name) {
    return `Cosa facciamo con ${args.draft.name}?`;
  }

  return "Cosa vuoi fare con questo file?";
}

function buildCardSubtitle(args: {
  review: EventMenuImportReview;
  draft?: ExtractedEventMenuDraft | null;
}): string {
  if (!args.review.ok) {
    return "Il file non è abbastanza leggibile: scegli se riassumere, riprovare o annullare.";
  }

  const subtitle = draftSubtitle(args.draft);

  if (args.review.missing.length > 0) {
    return `${subtitle} Prima di salvarlo conviene controllare i punti mancanti.`;
  }

  return subtitle;
}

function optionFromPresentation(
  presentation: ActionPresentation,
): AssistantChoiceCardOption {
  return {
    label: presentation.label,
    subtitle: presentation.subtitle,
    badge: presentation.badge,
    quickReply: presentation.quickReply,
    target: presentation.target,
    actionLabel: presentation.actionLabel,
    tone: presentation.tone ?? "default",
  };
}

export function buildEventMenuImportChoiceCard(
  context: EventMenuImportChoiceCardContext,
): EventMenuImportChoiceCardResult {
  const draft = context.review.ok ? context.draft ?? null : null;

  const actions = prioritizeActions({
    review: context.review,
    draft,
  });

  const options = actions.map((action) =>
    optionFromPresentation(
      buildActionPresentation({
        action,
        draft,
        menuId: context.menuId,
        inquiryId: context.inquiryId,
      }),
    ),
  );

  const card = buildAssistantChoiceCard({
    title: buildCardTitle({
      review: context.review,
      draft,
    }),
    subtitle: buildCardSubtitle({
      review: context.review,
      draft,
    }),
    options,
  });

  return {
    card,
    meta: {
      source: "event_menu_import",
      hasDraft: Boolean(draft),
      actions,
      draftName: compactText(draft?.name, 160) || null,
      sourceFileName: compactText(draft?.sourceFileName, 220) || null,
    },
  };
}

export function buildEventMenuImportMeta(args: {
  review: EventMenuImportReview;
  draft?: ExtractedEventMenuDraft | null;
  menuId?: string | null;
  inquiryId?: string | null;
}) {
  const result = buildEventMenuImportChoiceCard({
    review: args.review,
    draft: args.draft ?? null,
    menuId: args.menuId,
    inquiryId: args.inquiryId,
  });

  return {
    assistantChoiceCard: result.card,
    eventMenuImport: result.meta,
  };
}
