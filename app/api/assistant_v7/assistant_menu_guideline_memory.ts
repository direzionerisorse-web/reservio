// app/api/assistant_v7/assistant_menu_guideline_memory.ts
// Memoria controllata per linee guida menu.
// Salva solo dopo conferma esplicita dell'utente.

type MenuGuidelinePending = {
  kind: "menu_guideline";
  scope: "restaurant";
  title: string;
  summary: string;
  details: string;
  menuKind: string;
  usedWeb: boolean;
  createdAt: string;
};

type MenuGuidelineMemoryReply = {
  answer: string;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 500)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function isMenuFlowData(flowData?: Record<string, unknown> | null) {
  return (
    String(flowData?.topic || "") === "operating_context" &&
    String(flowData?.operatingContextDomain || "") === "menu"
  );
}

function readPendingMenuGuideline(
  flowData?: Record<string, unknown> | null,
): MenuGuidelinePending | null {
  const raw = flowData?.pendingMenuGuideline;

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const row = raw as Partial<MenuGuidelinePending>;

  if (row.kind !== "menu_guideline") return null;

  const title = compactText(row.title, 180);
  const summary = compactText(row.summary, 360);
  const details = compactText(row.details, 3600);
  const menuKind = compactText(row.menuKind, 80) || "unknown";

  if (!title || !summary || !details) return null;

  return {
    kind: "menu_guideline",
    scope: "restaurant",
    title,
    summary,
    details,
    menuKind,
    usedWeb: row.usedWeb === true,
    createdAt: compactText(row.createdAt, 40) || new Date().toISOString(),
  };
}

function removePendingMenuGuideline(flowData: Record<string, unknown>) {
  const next = { ...flowData };
  delete next.pendingMenuGuideline;
  return next;
}

function isGuidelineConfirmMessage(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  if (
    text === "si" ||
    text === "sì" ||
    text === "ok" ||
    text === "va bene" ||
    text === "confermo"
  ) {
    return true;
  }

  return (
    text.includes("tienila come linea guida") ||
    text.includes("tieni come linea guida") ||
    text.includes("salvala come linea guida") ||
    text.includes("salva come linea guida") ||
    text.includes("memorizzala") ||
    text.includes("ricordala") ||
    text.includes("tienila per i prossimi menu")
  );
}

function isGuidelineDeclineMessage(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  return (
    text === "no" ||
    text.includes("no lascia stare") ||
    text.includes("non salvare") ||
    text.includes("non tenerla") ||
    text.includes("lascia stare") ||
    text.includes("non memorizzare")
  );
}

function titleForMenuKind(menuKind: string) {
  switch (menuKind) {
    case "event":
      return "Linea guida menu eventi";
    case "restaurant_card":
      return "Linea guida carta ristorante";
    case "weekend":
      return "Linea guida proposta weekend";
    case "tasting":
      return "Linea guida menu degustazione";
    case "beverage":
      return "Linea guida beverage";
    case "structure":
      return "Linea guida struttura menu";
    default:
      return "Linea guida menu del locale";
  }
}

function stripGuidelineQuestion(answer: string) {
  return String(answer || "")
    .replace(
      /Vuoi che tenga questa come linea guida per i prossimi menu del locale\?\s*Basta dirmi sì\./gi,
      "",
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function buildSummaryFromAnswer(answer: string) {
  const clean = stripGuidelineQuestion(answer);
  const lines = clean
    .split("\n")
    .map((line) => compactText(line, 260))
    .filter(Boolean)
    .filter((line) => !line.startsWith("|---"))
    .filter((line) => !line.startsWith("#"))
    .filter((line) => !line.toLowerCase().includes("vuoi che tenga questa"));

  const useful = lines
    .filter((line) => {
      const lower = line.toLowerCase();
      return (
        lower.includes("menu") ||
        lower.includes("linea") ||
        lower.includes("bevande") ||
        lower.includes("bambini") ||
        lower.includes("torta") ||
        lower.includes("stagionale") ||
        lower.includes("servizio") ||
        lower.includes("formula")
      );
    })
    .slice(0, 4);

  return compactText(
    useful.length > 0
      ? useful.join(" ")
      : "Linea menu da riusare come riferimento operativo del locale.",
    360,
  );
}

export function buildPendingMenuGuidelineFromMenuAnswer(args: {
  answer: string;
  flowData?: Record<string, unknown> | null;
  usedWeb?: boolean;
}): MenuGuidelinePending | null {
  if (!isMenuFlowData(args.flowData)) return null;

  const answer = String(args.answer || "").trim();
  if (!answer) return null;

  const normalizedAnswer = normalizeText(answer);

  const hasGuidelineQuestion =
    normalizedAnswer.includes("linea guida per i prossimi menu") ||
    normalizedAnswer.includes("tenga questa come linea guida");

  const hasConcreteMenu =
    normalizedAnswer.includes("scheda menu") ||
    normalizedAnswer.includes("versione piu moderna del menu") ||
    normalizedAnswer.includes("menu adulti") ||
    normalizedAnswer.includes("linea consigliata") ||
    normalizedAnswer.includes("linea piu attuale");

  if (!hasGuidelineQuestion && !hasConcreteMenu) return null;

  const menuKind = compactText(args.flowData?.menuKind, 80) || "unknown";
  const details = compactText(stripGuidelineQuestion(answer), 3600);
  const summary = buildSummaryFromAnswer(answer);

  if (!details || !summary) return null;

  return {
    kind: "menu_guideline",
    scope: "restaurant",
    title: titleForMenuKind(menuKind),
    summary,
    details,
    menuKind,
    usedWeb: args.usedWeb === true,
    createdAt: new Date().toISOString(),
  };
}

function buildDedupKey(args: {
  restaurantId: string;
  pending: MenuGuidelinePending;
}) {
  return [
    "nora_menu_guideline_v1",
    args.restaurantId,
    args.pending.menuKind,
    normalizeText(args.pending.title).slice(0, 120),
    normalizeText(args.pending.summary).slice(0, 180),
  ].join("|");
}

async function enqueueMenuGuidelineJob(args: {
  db: any;
  restaurantId: string;
  dedupKey: string;
}) {
  const { data, error } = await args.db
    .from("ops_memory_jobs")
    .insert({
      restaurant_id: args.restaurantId,
      source_type: "nora.menu_guideline",
      source_ref: args.dedupKey,
      status: "queued",
    })
    .select("id")
    .single();

  if (error) throw new Error(`memory_job_failed: ${error.message}`);

  const id = compactText(data?.id, 120);
  if (!id) throw new Error("memory_job_failed: missing_job_id");

  return id;
}

async function writeMenuGuidelineMemory(args: {
  db: any;
  restaurantId: string;
  sessionId?: string | null;
  userMessage: string;
  pending: MenuGuidelinePending;
}) {
  const dedupKey = buildDedupKey({
    restaurantId: args.restaurantId,
    pending: args.pending,
  });

  const existing = await args.db
    .from("ops_memory_items")
    .select("id")
    .eq("restaurant_id", args.restaurantId)
    .eq("dedup_key", dedupKey)
    .maybeSingle();

  if (existing.error) {
    throw new Error(`memory_dedupe_failed: ${existing.error.message}`);
  }

  if (existing.data?.id) {
    return {
      saved: false,
      duplicate: true,
      id: compactText(existing.data.id, 120),
      dedupKey,
    };
  }

  const jobId = await enqueueMenuGuidelineJob({
    db: args.db,
    restaurantId: args.restaurantId,
    dedupKey,
  });

  const payload = {
    restaurant_id: args.restaurantId,
    service_date: getLocalISODate(),
    category: "operations",
    kind: "menu_guideline",
    title: args.pending.title,
    summary: args.pending.summary,
    details: args.pending.details,
    source: "nora",
    source_job_id: jobId,
    confidence: 0.78,
    importance: 3,
    visibility: "internal",
    scope: "restaurant",
    dedup_key: dedupKey,
    evidence: {
      source: "nora",
      version: 1,
      origin: "menu_guideline_confirmation",
      session_id: compactText(args.sessionId, 160) || null,
      user_message: compactText(args.userMessage, 500),
      menu_kind: args.pending.menuKind,
      used_web: args.pending.usedWeb,
      created_at: args.pending.createdAt,
    },
  };

  const { data, error } = await args.db
    .from("ops_memory_items")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    throw new Error(`memory_item_failed: ${error.message}`);
  }

  return {
    saved: true,
    duplicate: false,
    id: compactText(data?.id, 120) || null,
    dedupKey,
  };
}

export async function handleMenuGuidelineMemoryReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db: any | null;
  restaurantId?: string | null;
  sessionId?: string | null;
}): Promise<MenuGuidelineMemoryReply | null> {
  if (!isMenuFlowData(args.activeFlowData)) return null;

  const pending = readPendingMenuGuideline(args.activeFlowData);
  if (!pending) return null;

  const isConfirm = isGuidelineConfirmMessage(args.message);
  const isDecline = isGuidelineDeclineMessage(args.message);

  if (!isConfirm && !isDecline) return null;

  const nextFlowData = removePendingMenuGuideline(args.activeFlowData || {});

  if (isDecline) {
    return {
      answer:
        "Va bene, non la salvo come linea guida. Restiamo liberi di cambiarla per il prossimo menu.",
      flowData: nextFlowData,
      meta: {
        menuGuidelineMemory: {
          attempted: false,
          saved: false,
          skipped: true,
          reason: "user_declined",
        },
      },
    };
  }

  const restaurantId = compactText(args.restaurantId, 120);

  if (!restaurantId || !args.db) {
    return {
      answer:
        "Ho capito la linea, ma non riesco a salvarla in modo sicuro adesso. Meglio non dirti che l'ho memorizzata se non posso verificarlo.",
      flowData: {
        ...args.activeFlowData,
        pendingMenuGuideline: pending,
      },
      meta: {
        menuGuidelineMemory: {
          attempted: true,
          saved: false,
          skipped: true,
          reason: !restaurantId ? "missing_restaurant_id" : "missing_db",
        },
      },
    };
  }

  try {
    const write = await writeMenuGuidelineMemory({
      db: args.db,
      restaurantId,
      sessionId: args.sessionId ?? null,
      userMessage: args.message,
      pending,
    });

    if (write.duplicate) {
      return {
        answer:
          "Questa linea era già presente tra le indicazioni del locale, quindi non la duplico. La tengo come riferimento per i prossimi menu.",
        flowData: nextFlowData,
        meta: {
          menuGuidelineMemory: {
            attempted: true,
            saved: false,
            duplicate: true,
            memoryItemId: write.id,
          },
        },
      };
    }

    return {
      answer:
        "Perfetto, la tengo come linea guida del locale per i prossimi menu.",
      flowData: nextFlowData,
      meta: {
        menuGuidelineMemory: {
          attempted: true,
          saved: true,
          duplicate: false,
          memoryItemId: write.id,
        },
      },
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "menu_guideline_memory_failed";

    console.warn("[nora menu guideline memory] save failed", message);

    return {
      answer:
        "Ho capito la linea, ma non riesco a salvarla in modo sicuro adesso. Meglio non dirti che l'ho memorizzata se non posso verificarlo.",
      flowData: {
        ...args.activeFlowData,
        pendingMenuGuideline: pending,
      },
      meta: {
        menuGuidelineMemory: {
          attempted: true,
          saved: false,
          skipped: true,
          reason: "write_failed",
          warning: message,
        },
      },
    };
  }
}