// app/api/assistant_v7/assistant_choice_card.ts
// Helper runtime-safe per costruire scelte cliccabili nella chat Nora.
// La UI legge meta.assistantChoiceCard e rende una scheda con pulsanti.

export type AssistantChoiceCardTone = "default" | "positive" | "danger";

export type AssistantChoiceCardOption = {
  label: string;
  subtitle?: string;
  badge?: string;
  target?: string;
  quickReply?: string;
  actionLabel?: string;
  tone?: AssistantChoiceCardTone;
};

export type AssistantChoiceCard = {
  title: string;
  subtitle?: string;
  options: AssistantChoiceCardOption[];
};

function compactText(value: unknown, max = 220) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeTone(value: unknown): AssistantChoiceCardTone {
  const raw = compactText(value, 20);

  if (raw === "positive" || raw === "danger") return raw;

  return "default";
}

export function buildAssistantChoiceCard(args: {
  title: string;
  subtitle?: string;
  options: AssistantChoiceCardOption[];
}): AssistantChoiceCard | null {
  const title = compactText(args.title, 120);
  if (!title) return null;

  const options: AssistantChoiceCardOption[] = args.options
    .map((option): AssistantChoiceCardOption | null => {
      const label = compactText(option.label, 120);
      const target = compactText(option.target, 260);
      const quickReply = compactText(option.quickReply, 220);

      if (!label || (!target && !quickReply)) return null;

      return {
        label,
        subtitle: compactText(option.subtitle, 180) || undefined,
        badge: compactText(option.badge, 60) || undefined,
        target: target || undefined,
        quickReply: quickReply || undefined,
        actionLabel:
          compactText(option.actionLabel, 40) ||
          (target ? "Apri" : "Scegli"),
        tone: normalizeTone(option.tone),
      };
    })
    .filter((option): option is AssistantChoiceCardOption => option !== null)
    .slice(0, 10);

  if (!options.length) return null;

  return {
    title,
    subtitle: compactText(args.subtitle, 220) || undefined,
    options,
  };
}

export function buildWhatsAppRecipientChoiceCard(args: {
  audienceHint?: "customer" | "staff" | "manager" | "owner" | null;
}) {
  const audienceHint = args.audienceHint || null;

  const customerFirst: AssistantChoiceCardOption[] = [
    {
      label: "Cliente",
      subtitle: "Cliente del tavolo, della prenotazione o dell’evento.",
      badge: "Cliente",
      quickReply: "cliente",
      actionLabel: "Scegli",
      tone: "positive",
    },
    {
      label: "Responsabile di sala",
      subtitle: "Per far gestire il messaggio durante il servizio.",
      badge: "Sala",
      quickReply: "responsabile di sala",
      actionLabel: "Scegli",
    },
    {
      label: "Direzione / proprietario",
      subtitle: "Per inviare il testo a chi deve decidere.",
      badge: "Direzione",
      quickReply: "direzione",
      actionLabel: "Scegli",
    },
    {
      label: "Numero manuale",
      subtitle: "Inserisci tu il numero o il nome esatto del contatto.",
      badge: "Manuale",
      quickReply: "numero manuale",
      actionLabel: "Scegli",
    },
  ];

  const staffFirst: AssistantChoiceCardOption[] = [
    {
      label: "Responsabile di sala",
      subtitle: "Per coordinare subito il servizio.",
      badge: "Sala",
      quickReply: "responsabile di sala",
      actionLabel: "Scegli",
      tone: "positive",
    },
    {
      label: "Direzione / proprietario",
      subtitle: "Per informare chi deve decidere.",
      badge: "Direzione",
      quickReply: "direzione",
      actionLabel: "Scegli",
    },
    {
      label: "Staff / squadra",
      subtitle: "Per mandarlo al gruppo operativo.",
      badge: "Staff",
      quickReply: "staff",
      actionLabel: "Scegli",
    },
    {
      label: "Numero manuale",
      subtitle: "Inserisci tu il numero o il nome esatto del contatto.",
      badge: "Manuale",
      quickReply: "numero manuale",
      actionLabel: "Scegli",
    },
  ];

  return buildAssistantChoiceCard({
    title: "A chi lo mandiamo?",
    subtitle:
      "Scegli il destinatario e preparo WhatsApp con il testo già pronto.",
    options:
      audienceHint === "staff" || audienceHint === "manager"
        ? staffFirst
        : customerFirst,
  });
}