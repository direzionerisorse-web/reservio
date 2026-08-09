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
  secondaryTarget?: string;
  secondaryQuickReply?: string;
  secondaryActionLabel?: string;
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
  secondaryTarget?: string;
  secondaryQuickReply?: string;
  secondaryActionLabel?: string;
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
  if (args.kind === "menu") return args.target ? "Usa nel nuovo evento" : "Scegli";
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
  const secondaryTarget = compactText(option.secondaryTarget, 260);
  const secondaryQuickReply = compactText(option.secondaryQuickReply, 220);

  if (
    !label ||
    (!target && !quickReply && !secondaryTarget && !secondaryQuickReply)
  ) {
    return null;
  }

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
    secondaryTarget: secondaryTarget || undefined,
    secondaryQuickReply: secondaryQuickReply || undefined,
    secondaryActionLabel:
      compactText(option.secondaryActionLabel, 40) || undefined,
    tone: normalizeTone(option.tone),
  };
}

function buildFloorPlanTableTarget(args: {
  areaId?: string | null;
  tableId?: string | null;
  reservationId?: string | null;
}) {
  const areaId = compactText(args.areaId, 120);
  const tableId = compactText(args.tableId, 120);
  const reservationId = compactText(args.reservationId, 120);

  if (!areaId && !tableId && !reservationId) return "";

  const params = new URLSearchParams();

  if (areaId) params.set("areaId", areaId);
  if (tableId) params.set("tableId", tableId);
  if (reservationId) params.set("reservationId", reservationId);

  return `/admin/tables/advanced-page?${params.toString()}`;
}

function buildCockpitLiveTableTarget(args: {
  areaId?: string | null;
  tableId?: string | null;
  reservationId?: string | null;
}) {
  const areaId = compactText(args.areaId, 120);
  const tableId = compactText(args.tableId, 120);
  const reservationId = compactText(args.reservationId, 120);

  const params = new URLSearchParams();

  if (areaId) params.set("areaId", areaId);
  if (tableId) params.set("tableId", tableId);
  if (reservationId) params.set("reservationId", reservationId);

  const query = params.toString();

  return query ? `/admin/cockpit-live?${query}` : "/admin/cockpit-live";
}

function buildReservationTarget(reservationId?: string | null) {
  const id = compactText(reservationId, 120);
  if (!id) return "";

  return `/admin/reservations/manage?reservationId=${encodeURIComponent(id)}`;
}

function buildCustomerTarget(customerId?: string | null) {
  const id = compactText(customerId, 120);
  if (!id) return "";

  return `/admin/customers?customerId=${encodeURIComponent(id)}`;
}

function buildCustomerEventTarget(customerId?: string | null) {
  const id = compactText(customerId, 120);
  if (!id) return "";

  return `/admin/events/new?customerId=${encodeURIComponent(id)}`;
}

function normalizeTableLabel(args: {
  tableName?: string | null;
  tableNumber?: string | number | null;
}) {
  const tableName = compactText(args.tableName, 80);
  if (tableName) return tableName;

  const tableNumber = compactText(args.tableNumber, 40);
  if (tableNumber) return `Tavolo ${tableNumber}`;

  return "Tavolo";
}

function normalizeTableStatusLabel(status?: string | null) {
  const raw = compactText(status, 80);
  const value = raw.toLowerCase();

  if (!value) return "";

  if (
    value === "available" ||
    value === "free" ||
    value === "libero" ||
    value === "libera"
  ) {
    return "Libero";
  }

  if (
    value === "occupied" ||
    value === "busy" ||
    value === "occupato" ||
    value === "occupata"
  ) {
    return "Occupato";
  }

  if (
    value === "reserved" ||
    value === "prenotato" ||
    value === "prenotata"
  ) {
    return "Prenotato";
  }

  if (
    value === "arriving" ||
    value === "in_arrivo" ||
    value === "arrivo"
  ) {
    return "In arrivo";
  }

  if (
    value === "extended_stay" ||
    value === "extended" ||
    value === "sosta lunga"
  ) {
    return "Sosta lunga";
  }

  if (
    value === "fully_seated" ||
    value === "fully-seated" ||
    value === "seduto" ||
    value === "seduti"
  ) {
    return "Seduto";
  }

  return raw;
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
    .filter((option): option is AssistantChoiceCardOption => option !== null);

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
          secondaryTarget: entity.secondaryTarget,
          secondaryQuickReply: entity.secondaryQuickReply,
          secondaryActionLabel: entity.secondaryActionLabel,
          tone: entity.tone,
        },
        entity.kind,
      ),
    )
    .filter((option): option is AssistantChoiceCardOption => option !== null);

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
    id?: string | null;
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    target?: string | null;
    quickReply?: string | null;
    badge?: string | null;
    actionLabel?: string | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Quale cliente apriamo?",
    subtitle:
      args.subtitle ||
      "Ho trovato più clienti possibili. Scegli quello giusto.",
    entities: args.customers.map((customer): AssistantChoiceEntity => {
      const id = compactText(customer.id, 120);
      const name = compactText(customer.name, 120);
      const phone = compactText(customer.phone, 40);
      const email = compactText(customer.email, 90);
      const target =
        compactText(customer.target, 260) || buildCustomerTarget(id);

      return {
        kind: "customer",
        label: name || phone || email || "Cliente",
        subtitle: [phone, email].filter(Boolean).join(" · ") || undefined,
        badge: compactText(customer.badge, 60) || "Cliente",
        target: target || undefined,
        secondaryTarget: buildCustomerEventTarget(id) || undefined,
        secondaryActionLabel: id ? "Crea evento" : undefined,
        quickReply:
          compactText(customer.quickReply, 220) || name || phone || email,
        actionLabel: compactText(customer.actionLabel, 40) || undefined,
        tone: "positive",
      };
    }),
  });
}

export function buildReservationChoiceCard(args: {
  title?: string;
  subtitle?: string;
  reservations: Array<{
    id?: string | null;
    guestName?: string | null;
    date?: string | null;
    time?: string | null;
    pax?: string | number | null;
    area?: string | null;
    target?: string | null;
    quickReply?: string | null;
    badge?: string | null;
    actionLabel?: string | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Quale prenotazione apriamo?",
    subtitle:
      args.subtitle ||
      "Ho trovato più prenotazioni possibili. Scegli quella corretta.",
    entities: args.reservations.map((reservation): AssistantChoiceEntity => {
      const id = compactText(reservation.id, 120);
      const guestName = compactText(reservation.guestName, 120);
      const date = compactText(reservation.date, 40);
      const time = compactText(reservation.time, 20);
      const pax = compactText(reservation.pax, 20);
      const area = compactText(reservation.area, 80);
      const target =
        compactText(reservation.target, 260) || buildReservationTarget(id);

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
        target: target || undefined,
        quickReply:
          compactText(reservation.quickReply, 220) ||
          [guestName, date, time].filter(Boolean).join(" "),
        actionLabel: compactText(reservation.actionLabel, 40) || undefined,
        tone: "positive",
      };
    }),
  });
}

export function buildTableChoiceCard(args: {
  title?: string;
  subtitle?: string;
  tables: Array<{
    tableId?: string | null;
    tableNumber?: string | number | null;
    tableName?: string | null;
    area?: string | null;
    areaId?: string | null;
    status?: string | null;
    pax?: string | number | null;
    time?: string | null;
    customerName?: string | null;
    phone?: string | null;
    reservationId?: string | null;
    target?: string | null;
    quickReply?: string | null;
    badge?: string | null;
    actionLabel?: string | null;
    tone?: AssistantChoiceCardTone | null;
  }>;
}) {
  return buildAssistantEntityChoiceCard({
    title: args.title || "Quale tavolo apriamo?",
    subtitle:
      args.subtitle || "Ho trovato più tavoli possibili. Scegli quello giusto.",
    entities: args.tables.map((table): AssistantChoiceEntity => {
      const tableId = compactText(table.tableId, 120);
      const tableNumber = compactText(table.tableNumber, 40);
      const tableName = normalizeTableLabel({
        tableName: table.tableName,
        tableNumber: table.tableNumber,
      });
      const area = compactText(table.area, 80);
      const areaId = compactText(table.areaId, 120);
      const status = normalizeTableStatusLabel(table.status);
      const pax = compactText(table.pax, 20);
      const time = compactText(table.time, 20);
      const customerName = compactText(table.customerName, 120);
      const phone = compactText(table.phone, 40);
      const reservationId = compactText(table.reservationId, 120);
      const target =
        compactText(table.target, 260) ||
        buildFloorPlanTableTarget({
          areaId,
          tableId,
          reservationId,
        });

      const cockpitTarget = buildCockpitLiveTableTarget({
        areaId,
        tableId,
        reservationId,
      });

      const subtitle = [
        area,
        time,
        pax ? `${pax} pax` : "",
        customerName,
        phone,
        status,
      ]
        .filter(Boolean)
        .join(" · ");

      return {
        kind: "table",
        label: tableName,
        subtitle: subtitle || undefined,
        badge:
          compactText(table.badge, 60) ||
          (reservationId ? "Con prenotazione" : area || "Tavolo"),
        target: target || undefined,
        quickReply:
          compactText(table.quickReply, 220) ||
          [
            tableNumber ? `tavolo ${tableNumber}` : tableName,
            area,
            customerName,
          ]
            .filter(Boolean)
            .join(" "),
        actionLabel:
          compactText(table.actionLabel, 40) ||
          (target ? "Apri plan sala" : "Scegli"),
        secondaryTarget: cockpitTarget,
        secondaryActionLabel: "Apri controllo live",
        tone: normalizeTone(table.tone),
      };
    }),
  });
}

export function buildTableActionChoiceCard(args: {
  title?: string;
  subtitle?: string;
  table: {
    tableId?: string | null;
    tableNumber?: string | number | null;
    tableName?: string | null;
    area?: string | null;
    areaId?: string | null;
    status?: string | null;
    pax?: string | number | null;
    customerName?: string | null;
    phone?: string | null;
    reservationId?: string | null;
    customerId?: string | null;
  };
  includeCheckout?: boolean;
  includeReservation?: boolean;
  includeCustomer?: boolean;
  includeWhatsApp?: boolean;
}) {
  const tableId = compactText(args.table.tableId, 120);
  const tableNumber = compactText(args.table.tableNumber, 40);
  const tableName = normalizeTableLabel({
    tableName: args.table.tableName,
    tableNumber: args.table.tableNumber,
  });
  const area = compactText(args.table.area, 80);
  const areaId = compactText(args.table.areaId, 120);
  const status = normalizeTableStatusLabel(args.table.status);
  const pax = compactText(args.table.pax, 20);
  const customerName = compactText(args.table.customerName, 120);
  const phone = compactText(args.table.phone, 40);
  const reservationId = compactText(args.table.reservationId, 120);
  const customerId = compactText(args.table.customerId, 120);

  const tableTarget = buildFloorPlanTableTarget({
    areaId,
    tableId,
    reservationId,
  });

  const cockpitTarget = buildCockpitLiveTableTarget({
    areaId,
    tableId,
    reservationId,
  });

  const reservationTarget = buildReservationTarget(reservationId);
  const customerTarget = buildCustomerTarget(customerId);

  const subtitle = [
    area,
    pax ? `${pax} pax` : "",
    customerName,
    status,
  ]
    .filter(Boolean)
    .join(" · ");

  const options: AssistantChoiceCardOption[] = [
    {
      label: tableName,
      subtitle: subtitle || "Apri la gestione del tavolo.",
      badge: area || "Tavolo",
      target: tableTarget || undefined,
      quickReply: tableTarget
        ? undefined
        : [tableNumber ? `tavolo ${tableNumber}` : tableName, area]
            .filter(Boolean)
            .join(" "),
      actionLabel: "Apri plan sala",
      secondaryTarget: cockpitTarget,
      secondaryActionLabel: "Apri controllo live",
      tone: "positive",
    },
  ];

  if (args.includeReservation !== false && reservationId) {
    options.push({
      label: customerName || "Prenotazione collegata",
      subtitle: [area, pax ? `${pax} pax` : "", status]
        .filter(Boolean)
        .join(" · "),
      badge: "Prenotazione",
      target: reservationTarget || undefined,
      quickReply: reservationTarget
        ? undefined
        : `apri prenotazione ${reservationId}`,
      actionLabel: "Apri prenotazione",
      tone: "positive",
    });
  }

  if (args.includeCustomer !== false && (customerId || customerName || phone)) {
    options.push({
      label: customerName || phone || "Cliente",
      subtitle: phone || "Scheda cliente",
      badge: "Cliente",
      target: customerTarget || undefined,
      quickReply:
        customerTarget || !customerName
          ? undefined
          : `apri cliente ${customerName}`,
      actionLabel: customerTarget ? "Apri cliente" : "Scegli",
      tone: "default",
    });
  }

  if (args.includeWhatsApp !== false && phone) {
    options.push({
      label: customerName ? `Scrivi a ${customerName}` : "Scrivi al cliente",
      subtitle: phone,
      badge: "WhatsApp",
      quickReply: `scrivi su WhatsApp a ${customerName || phone}`,
      actionLabel: "Scrivi",
      tone: "positive",
    });
  }

  if (args.includeCheckout) {
    options.push({
      label: "Libera tavolo",
      subtitle: "Chiude il tavolo quando il servizio è terminato.",
      badge: "Sala",
      quickReply: `libera ${tableNumber ? `tavolo ${tableNumber}` : tableName}`,
      actionLabel: "Libera",
      tone: "danger",
    });
  }

  return buildAssistantChoiceCard({
    title: args.title || "Cosa facciamo con questo tavolo?",
    subtitle: args.subtitle || subtitle || "Scegli l’azione giusta.",
    options,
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
