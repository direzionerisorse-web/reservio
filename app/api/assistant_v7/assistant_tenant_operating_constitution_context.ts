type SupabaseLike = {
  from: (table: string) => any;
};

export type TenantConstitutionArea =
  | "identita_servizio"
  | "cliente_e_sala"
  | "squadra_e_ruoli"
  | "qualita_compromessi"
  | "menu_e_costi"
  | "eventi_comunicazione"
  | "controlli_sensibili";

export type TenantConstitutionSeverity =
  | "bloccante"
  | "importante"
  | "standard"
  | "preferenza";

export type TenantOperatingConstitutionItem = {
  id: string;
  area: TenantConstitutionArea;
  priority: number;
  ruleText: string;
  exceptions: string | null;
  severity: TenantConstitutionSeverity;
};

export type TenantOperatingConstitutionContext = {
  enabled: boolean;
  hasPublishedConstitution: boolean;
  reason: string;
  constitutionId: string | null;
  version: number | null;
  title: string | null;
  approvedAt: string | null;
  itemCount: number;
  blockingCount: number;
  importantCount: number;
  areas: TenantConstitutionArea[];
  items: TenantOperatingConstitutionItem[];
  promptBlock: string;
  promptHint: string;
  summary: string;
};

type FetchTenantOperatingConstitutionContextArgs = {
  admin: SupabaseLike | null;
  restaurantId?: string | null;
  maxItems?: number;
  maxChars?: number;
};

const AREAS: TenantConstitutionArea[] = [
  "identita_servizio",
  "cliente_e_sala",
  "squadra_e_ruoli",
  "qualita_compromessi",
  "menu_e_costi",
  "eventi_comunicazione",
  "controlli_sensibili",
];

const SEVERITIES: TenantConstitutionSeverity[] = [
  "bloccante",
  "importante",
  "standard",
  "preferenza",
];

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function truncateText(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, Math.max(0, maxChars - 1)).trim()}…`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asArea(value: unknown): TenantConstitutionArea | null {
  const normalized = normalizeText(value);
  return AREAS.includes(normalized as TenantConstitutionArea)
    ? (normalized as TenantConstitutionArea)
    : null;
}

function asSeverity(value: unknown): TenantConstitutionSeverity {
  const normalized = normalizeText(value);
  return SEVERITIES.includes(normalized as TenantConstitutionSeverity)
    ? (normalized as TenantConstitutionSeverity)
    : "standard";
}

function areaLabel(area: TenantConstitutionArea): string {
  switch (area) {
    case "identita_servizio":
      return "identita servizio";
    case "cliente_e_sala":
      return "cliente e sala";
    case "squadra_e_ruoli":
      return "squadra e ruoli";
    case "qualita_compromessi":
      return "qualita e compromessi";
    case "menu_e_costi":
      return "menu e costi";
    case "eventi_comunicazione":
      return "eventi e comunicazione";
    case "controlli_sensibili":
      return "controlli sensibili";
  }
}

function emptyContext(reason: string): TenantOperatingConstitutionContext {
  return {
    enabled: true,
    hasPublishedConstitution: false,
    reason,
    constitutionId: null,
    version: null,
    title: null,
    approvedAt: null,
    itemCount: 0,
    blockingCount: 0,
    importantCount: 0,
    areas: [],
    items: [],
    promptBlock: "",
    promptHint: "",
    summary: "Nessuna costituzione operativa pubblicata disponibile.",
  };
}

function normalizeItem(row: unknown): TenantOperatingConstitutionItem | null {
  const rec = asRecord(row);
  if (!rec) return null;

  const id = normalizeText(rec.id);
  const area = asArea(rec.area);
  const ruleText = normalizeText(rec.rule_text);
  if (!id || !area || !ruleText) return null;

  return {
    id,
    area,
    priority:
      typeof rec.priority === "number" && Number.isFinite(rec.priority)
        ? rec.priority
        : 50,
    ruleText,
    exceptions: normalizeText(rec.exceptions) || null,
    severity: asSeverity(rec.severity),
  };
}

function buildPromptBlock(args: {
  version: number | null;
  title: string | null;
  approvedAt: string | null;
  items: TenantOperatingConstitutionItem[];
  maxChars: number;
}): string {
  const itemLines = args.items.map((item) => {
    const exceptionLine = item.exceptions
      ? ` Eccezioni approvate: ${item.exceptions}`
      : "";
    return `- [${item.severity}] ${areaLabel(item.area)}: ${item.ruleText}${exceptionLine}`;
  });

  return truncateText(
    [
      "NORA_TENANT_OPERATING_CONSTITUTION_V1",
      `Versione pubblicata: ${args.version ?? "n.d."}`,
      args.title ? `Titolo: ${args.title}` : "",
      args.approvedAt ? `Approvata il: ${args.approvedAt}` : "",
      "Questi sono standard locali approvati dal titolare.",
      "Gerarchia: dati live e situazione reale del turno prima di tutto; poi standard locale approvato; poi memoria confermata; poi mestiere generale.",
      "La memoria vissuta non sovrascrive uno standard approvato: se emerge tensione, segnala la tensione con prudenza e non decidere da sola.",
      "Non dire che hai messo un conflitto in coda se il sistema non lo conferma.",
      "Usa le severita cosi: bloccante = non ignorare; importante = proteggi salvo emergenza reale; standard = orienta la risposta; preferenza = adatta tono e proposta.",
      "",
      ...itemLines,
    ]
      .filter(Boolean)
      .join("\n"),
    args.maxChars,
  );
}

export async function fetchTenantOperatingConstitutionContext(
  args: FetchTenantOperatingConstitutionContextArgs,
): Promise<TenantOperatingConstitutionContext> {
  const { admin, restaurantId, maxItems = 8, maxChars = 1800 } = args;

  if (!restaurantId) return emptyContext("missing_restaurant_id");
  if (!admin) return emptyContext("missing_supabase_admin");

  try {
    const { data: constitution, error: constitutionError } = await admin
      .from("tenant_operating_constitutions")
      .select("id, version, title, approved_at")
      .eq("restaurant_id", restaurantId)
      .eq("status", "published")
      .maybeSingle();

    if (constitutionError) {
      console.warn(
        "fetchTenantOperatingConstitutionContext constitution error:",
        constitutionError,
      );
      return emptyContext("constitution_query_error");
    }

    const constitutionRecord = asRecord(constitution);
    const constitutionId = normalizeText(constitutionRecord?.id);
    if (!constitutionId) return emptyContext("no_published_constitution");

    const { data: itemRows, error: itemsError } = await admin
      .from("tenant_operating_constitution_items")
      .select("id, area, priority, rule_text, exceptions, severity")
      .eq("restaurant_id", restaurantId)
      .eq("constitution_id", constitutionId)
      .eq("active", true)
      .order("priority", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(Math.max(1, maxItems));

    if (itemsError) {
      console.warn(
        "fetchTenantOperatingConstitutionContext items error:",
        itemsError,
      );
      return emptyContext("items_query_error");
    }

    const items = Array.isArray(itemRows)
      ? itemRows.map(normalizeItem).filter((item): item is TenantOperatingConstitutionItem => !!item)
      : [];

    if (!items.length) {
      return {
        ...emptyContext("published_constitution_without_active_items"),
        hasPublishedConstitution: true,
        constitutionId,
        version:
          typeof constitutionRecord?.version === "number"
            ? constitutionRecord.version
            : null,
        title: normalizeText(constitutionRecord?.title) || null,
        approvedAt: normalizeText(constitutionRecord?.approved_at) || null,
      };
    }

    const areas = Array.from(new Set(items.map((item) => item.area)));
    const blockingCount = items.filter(
      (item) => item.severity === "bloccante",
    ).length;
    const importantCount = items.filter(
      (item) => item.severity === "importante",
    ).length;
    const version =
      typeof constitutionRecord?.version === "number"
        ? constitutionRecord.version
        : null;
    const title = normalizeText(constitutionRecord?.title) || null;
    const approvedAt = normalizeText(constitutionRecord?.approved_at) || null;
    const promptBlock = buildPromptBlock({
      version,
      title,
      approvedAt,
      items,
      maxChars,
    });

    return {
      enabled: true,
      hasPublishedConstitution: true,
      reason: "published_constitution_loaded",
      constitutionId,
      version,
      title,
      approvedAt,
      itemCount: items.length,
      blockingCount,
      importantCount,
      areas,
      items,
      promptBlock,
      promptHint:
        blockingCount > 0
          ? "Standard locale pubblicato presente: proteggi prima i principi bloccanti."
          : "Standard locale pubblicato presente: usalo come cultura operativa del locale.",
      summary: `Costituzione operativa pubblicata v${version ?? "n.d."}: ${items.length} principi attivi.`,
    };
  } catch (error) {
    console.warn("fetchTenantOperatingConstitutionContext error:", error);
    return emptyContext("unexpected_error");
  }
}
