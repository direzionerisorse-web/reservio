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

export type AssistantChoiceEntityKind =
  | "customer"
  | "reservation"
  | "table"
  | "staff"
  | "manager"
  | "event"
  | "menu"
  | "operation";

export type AssistantChoiceEntity = {
  kind: AssistantChoiceEntityKind;
  label: string;
  subtitle?: string;
  badge?: string;
  target?: string;
  quickReply?: string;
  actionLabel?: string;
  tone?: AssistantChoiceCardTone;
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

function getDefaultActionLabel(args: {
  target?: string;
  quickReply?: string;
  kind?: AssistantChoiceEntityKind;
}) {
  if (args.kind === "customer") return args.target ? "Apri cliente" : "Scegli";
  if (args.kind === "reservation") {
    return args.target ? "Apri prenotazione" : "Scegli";
  }
  if (args.kind === "table") return args.target ? "Apri tavolo" : "Scegli";
  if (args.kind === "staff") return args.target ? "Apri scheda" : "Scegli";
  if (args.kind === "manager") return args.target ? "Apri scheda" : "Scegli";
  if (args.kind === "event") return args.target ? "Apri evento" : "Scegli";
  if (args.kind === "menu") return args.target ? "Usa per preventivo" : "Scegli";
  if (args.kind === "operation") return args.target ? "Apri" : "Scegli";

  return args.target ? "Apri" : "Scegli";
}

function normalizeChoiceOption(
  option: AssistantChoiceCardOption,
  kind?: AssistantChoiceEntityKind,
): AssistantChoiceCardOption | null {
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
      getDefaultActionLabel({
        target,
        quickReply,
        kind,
      }),
    tone: normalizeTone(option.tone),
  };
}

export function buildAssistantChoiceCard(args: {
  title: string;
  subtitle?: string;
  options: AssistantChoiceCardOption[];
}): AssistantChoiceCard | null {
  const title = compactText(args.title, 120);
  if (!title) return null;

  const options: AssistantChoiceCardOption[] = args.options
    .map((option): AssistantChoiceCardOption | null =>
      normalizeChoiceOption(option),
    )
    .filter((option): option is AssistantChoiceCardOption => option !== null)
    .slice(0, 10);

  if (!options.length) return null;

  return {
    title,
    subtitle: compactText(args.subtitle, 220) || undefined,
    options,
  };
}

export function buildAssistantEntityChoiceCard(args: {
  title: string;
  subtitle?: string;
  entities: AssistantChoiceEntity[];
}): AssistantChoiceCard | null {
  const title = compactText(args.title, 120);
  if (!title) return null;

  const options: AssistantChoiceCardOption[] = args.entities
    .map((entity): AssistantChoiceCardOption | null =>
      normalizeChoiceOption(
        {
          label: entity.label,
          subtitle: entity.subtitle,
          badge: entity.badge,
          target: entity.target,
          quickReply: entity.quickReply,
          actionLabel: entity.actionLabel,
          tone: entity.tone,
        },
        entity.kind,
      ),
    )
    .filter((option): option is AssistantChoiceCardOption => option !== null)
    .slice(0, 10);

  if (!options.length) return null;

  return {
    title,
    subtitle: compactText(args.subtitle, 220) || undefined,
    options,
  };
}

export function buildCustomerChoiceCard(args: {
  title?: string;
  subtitle?: string;
  customers: Array<{
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    target?: string | null;
    quickReply?: string | null;
    badge?: string | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Quale cliente apriamo?",
    subtitle:
      args.subtitle ||
      "Ho trovato più clienti possibili. Scegli quello giusto.",
    entities: args.customers.map((customer): AssistantChoiceEntity => {
      const name = compactText(customer.name, 120);
      const phone = compactText(customer.phone, 40);
      const email = compactText(customer.email, 90);

      return {
        kind: "customer",
        label: name || phone || email || "Cliente",
        subtitle: [phone, email].filter(Boolean).join(" · ") || undefined,
        badge: compactText(customer.badge, 60) || "Cliente",
        target: compactText(customer.target, 260) || undefined,
        quickReply:
          compactText(customer.quickReply, 220) || name || phone || email,
        tone: "positive",
      };
    }),
  });
}

export function buildReservationChoiceCard(args: {
  title?: string;
  subtitle?: string;
  reservations: Array<{
    guestName?: string | null;
    date?: string | null;
    time?: string | null;
    pax?: string | number | null;
    area?: string | null;
    target?: string | null;
    quickReply?: string | null;
    badge?: string | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Quale prenotazione apriamo?",
    subtitle:
      args.subtitle ||
      "Ho trovato più prenotazioni possibili. Scegli quella corretta.",
    entities: args.reservations.map((reservation): AssistantChoiceEntity => {
      const guestName = compactText(reservation.guestName, 120);
      const date = compactText(reservation.date, 40);
      const time = compactText(reservation.time, 20);
      const pax = compactText(reservation.pax, 20);
      const area = compactText(reservation.area, 80);

      const subtitle = [
        [date, time].filter(Boolean).join(" "),
        pax ? `${pax} pax` : "",
        area,
      ]
        .filter(Boolean)
        .join(" · ");

      return {
        kind: "reservation",
        label: guestName || "Prenotazione",
        subtitle: subtitle || undefined,
        badge: compactText(reservation.badge, 60) || "Prenotazione",
        target: compactText(reservation.target, 260) || undefined,
        quickReply:
          compactText(reservation.quickReply, 220) ||
          [guestName, date, time].filter(Boolean).join(" "),
        tone: "positive",
      };
    }),
  });
}

export function buildTableChoiceCard(args: {
  title?: string;
  subtitle?: string;
  tables: Array<{
    tableName?: string | null;
    area?: string | null;
    status?: string | null;
    pax?: string | number | null;
    target?: string | null;
    quickReply?: string | null;
    badge?: string | null;
    tone?: AssistantChoiceCardTone | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Quale tavolo apriamo?",
    subtitle:
      args.subtitle || "Ho trovato più tavoli possibili. Scegli quello giusto.",
    entities: args.tables.map((table): AssistantChoiceEntity => {
      const tableName = compactText(table.tableName, 80);
      const area = compactText(table.area, 80);
      const status = compactText(table.status, 80);
      const pax = compactText(table.pax, 20);

      const subtitle = [area, pax ? `${pax} pax` : "", status]
        .filter(Boolean)
        .join(" · ");

      return {
        kind: "table",
        label: tableName || "Tavolo",
        subtitle: subtitle || undefined,
        badge: compactText(table.badge, 60) || area || "Tavolo",
        target: compactText(table.target, 260) || undefined,
        quickReply:
          compactText(table.quickReply, 220) ||
          [tableName, area].filter(Boolean).join(" "),
        tone: normalizeTone(table.tone),
      };
    }),
  });
}

export function buildStaffChoiceCard(args: {
  title?: string;
  subtitle?: string;
  people: Array<{
    name?: string | null;
    role?: string | null;
    department?: string | null;
    target?: string | null;
    quickReply?: string | null;
    badge?: string | null;
    isManager?: boolean | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Chi scegliamo?",
    subtitle:
      args.subtitle ||
      "Ho trovato più persone possibili. Scegli quella corretta.",
    entities: args.people.map((person): AssistantChoiceEntity => {
      const name = compactText(person.name, 120);
      const role = compactText(person.role, 80);
      const department = compactText(person.department, 80);
      const isManager = Boolean(person.isManager);

      return {
        kind: isManager ? "manager" : "staff",
        label: name || role || "Persona",
        subtitle: [role, department].filter(Boolean).join(" · ") || undefined,
        badge:
          compactText(person.badge, 60) ||
          (isManager ? "Responsabile" : "Staff"),
        target: compactText(person.target, 260) || undefined,
        quickReply:
          compactText(person.quickReply, 220) ||
          [name, role].filter(Boolean).join(" "),
        tone: isManager ? "positive" : "default",
      };
    }),
  });
}

export function buildOperationalChoiceCard(args: {
  title?: string;
  subtitle?: string;
  options: Array<{
    label?: string | null;
    subtitle?: string | null;
    badge?: string | null;
    target?: string | null;
    quickReply?: string | null;
    actionLabel?: string | null;
    tone?: AssistantChoiceCardTone | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Cosa vuoi fare?",
    subtitle: args.subtitle || "Scegli l’azione giusta e vado avanti da lì.",
    entities: args.options.map((option): AssistantChoiceEntity => {
      const label = compactText(option.label, 120);

      return {
        kind: "operation",
        label: label || "Azione",
        subtitle: compactText(option.subtitle, 180) || undefined,
        badge: compactText(option.badge, 60) || undefined,
        target: compactText(option.target, 260) || undefined,
        quickReply: compactText(option.quickReply, 220) || label,
        actionLabel: compactText(option.actionLabel, 40) || undefined,
        tone: normalizeTone(option.tone),
      };
    }),
  });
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