// app/admin/director/page.tsx
// Centro Direzione, tenant-first via existing API routes.
// Server Component: fetches using cookies, fail-closed, no client-side supabase.

import { cookies, headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DirectorAutoRefresh } from "./DirectorAutoRefresh";

type DirectorCardStatus = "open" | "ack" | "done" | "dismissed" | string;

type DirectorCard = {
  id: string;
  restaurant_id?: string | null;

  title?: string | null;
  summary?: string | null;
  reason?: string | null;

  status?: DirectorCardStatus | null;

  priority?: number | null;
  category?: string | null;
  area_id?: string | null;
  related_date?: string | null;

  dedup_key?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;

  created_at?: string | null;
  updated_at?: string | null;

  evidence_json?: unknown[] | null;
  cta_json?: unknown | null;
  tags?: string[] | null;
  payload_json?: unknown | null;

  message?: string | null;
  evidence?: unknown[] | null;
  cta?: unknown[] | null;
};

type DirectorServiceStartSummary = {
  hasSignal: boolean;
  openingStatus: "regolare" | "con_anomalie" | null;
  completedDirectorChecks: number;
  totalDirectorChecks: number;
  answeredToolChecks: number;
  totalToolChecks: number;
  toolKoCount: number;
  haccpChecklistStatus: string | null;
  haccpMissingAssetCount: number;
  haccpOutOfRangeAssetCount: number;
};

type DirectorContextSnapshot = {
  service_date: string;
  service_start?: DirectorServiceStartSummary | null;
};

type DirectorSearchParams = {
  card?: string;
  q?: string;
  status?: string;
  prio?: string;
  view?: string;
  ok?: string;
  bulk?: string;
  err?: string;
};

type DirectorPageProps = {
  searchParams?: Promise<DirectorSearchParams>;
};

type DirectorCardFamily = "shift_open_briefing" | "event_inquiry_confirmed";

function safeStr(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function asNumber(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function fmtDateTimeIT(iso: string | null | undefined): string {
  const s = safeStr(iso);
  if (!s) return "—";

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;

  try {
    return new Intl.DateTimeFormat("it-IT", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

function formatDateOnlyIT(value: unknown): string {
  const raw = safeStr(value).trim();
  if (!raw) return "oggi";

  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;

  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;

  try {
    return new Intl.DateTimeFormat("it-IT", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return raw;
  }
}

function labelStatus(raw: string): string {
  const v = (raw || "").toLowerCase();
  if (v === "open") return "Nuovo";
  if (v === "ack") return "Preso in carico";
  if (v === "done") return "Risolto";
  if (v === "dismissed") return "Archiviato";
  if (!v || v === "—") return "—";
  return raw;
}

function labelPrioBucket(bucket: string): string {
  const v = (bucket || "").toLowerCase();
  if (v === "u") return "Urgente";
  if (v === "w") return "Attenzione";
  if (v === "i") return "Info";
  if (!v) return "Tutte";
  return bucket;
}

function prioBucketFromPriority(p: number): "u" | "w" | "i" {
  if (p >= 80) return "u";
  if (p >= 50) return "w";
  return "i";
}

function prioBadgeClass(bucket: "u" | "w" | "i"): string {
  if (bucket === "u") {
    return "bg-red-500/18 text-red-100 ring-1 ring-red-500/35";
  }
  if (bucket === "w") {
    return "bg-yellow-500/18 text-yellow-100 ring-1 ring-yellow-500/35";
  }
  return "bg-sky-500/18 text-sky-100 ring-1 ring-sky-500/35";
}

function statusBadgeClass(value: string): string {
  const v = value.toLowerCase();
  if (v === "open") {
    return "bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-500/30";
  }
  if (v === "ack") {
    return "bg-violet-500/15 text-violet-100 ring-1 ring-violet-500/30";
  }
  if (v === "done") {
    return "bg-slate-500/15 text-slate-100 ring-1 ring-slate-500/30";
  }
  if (v === "dismissed") {
    return "bg-zinc-500/15 text-zinc-200 ring-1 ring-zinc-500/30";
  }
  return "bg-zinc-500/15 text-zinc-200 ring-1 ring-zinc-500/30";
}

function getDirectorCardFamily(
  card: DirectorCard | null | undefined,
): DirectorCardFamily | null {
  const dedupKey = safeStr(card?.dedup_key).trim().toLowerCase();
  if (dedupKey.startsWith("card:shift:open-briefing:")) {
    return "shift_open_briefing";
  }
  if (dedupKey.startsWith("card:inquiry:confirmed:")) {
    return "event_inquiry_confirmed";
  }
  return null;
}

function directorCardMatchesFamily(
  card: DirectorCard | null | undefined,
  family: DirectorCardFamily,
): boolean {
  if (!card) return false;

  const dedupKey = safeStr(card.dedup_key).trim().toLowerCase();

  if (family === "shift_open_briefing") {
    return dedupKey.startsWith("card:shift:open-briefing:");
  }

  if (family === "event_inquiry_confirmed") {
    return dedupKey.startsWith("card:inquiry:confirmed:");
  }

  return false;
}

function directorCardFamilyLabel(family: DirectorCardFamily): string {
  if (family === "shift_open_briefing") return "briefing di avvio turno";
  if (family === "event_inquiry_confirmed") return "preventivi confermati";
  return family;
}

function buildOriginFromHeaders(h: Headers): string {
  const proto = h.get("x-forwarded-proto") || "http";
  const host = h.get("x-forwarded-host") || h.get("host");
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

async function fetchJSON<T>(
  origin: string,
  cookieHeader: string,
  path: string,
  extraHeaders?: HeadersInit,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const url = path.startsWith("http://") || path.startsWith("https://")
    ? path
    : `${origin}${path}`;

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
        ...(extraHeaders ?? {}),
      },
      cache: "no-store",
    });

    const status = res.status;
    const text = await res.text();

    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const msg =
        (json &&
        typeof json === "object" &&
        json !== null &&
        "error" in json &&
        typeof (json as any).error === "string"
          ? (json as any).error
          : `HTTP ${status}`) || `HTTP ${status}`;
      return { ok: false, status, error: msg };
    }

    if (json && typeof json === "object" && "data" in (json as any)) {
      return { ok: true, data: (json as any).data as T };
    }

    return { ok: true, data: json as T };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return { ok: false, status: 0, error: msg };
  }
}

async function patchCardStatus(
  origin: string,
  cookieHeader: string,
  cardId: string,
  status: "ack" | "done" | "dismissed",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const url = `${origin}/api/director/cards/${encodeURIComponent(cardId)}`;

  try {
    const res = await fetch(url, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
      },
      cache: "no-store",
      body: JSON.stringify({ status }),
    });

    if (!res.ok) {
      const text = await res.text();
      let msg = `Operazione non riuscita (codice ${res.status})`;

      try {
        const j = text ? JSON.parse(text) : null;
        if (
          j &&
          typeof j === "object" &&
          "error" in (j as any) &&
          typeof (j as any).error === "string"
        ) {
          msg = (j as any).error;
        }
      } catch {
        // ignore
      }

      return { ok: false, error: msg };
    }

    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Operazione non riuscita";
    return { ok: false, error: msg };
  }
}

async function patchCardsBulkStatus(
  origin: string,
  cookieHeader: string,
  family: DirectorCardFamily,
  status: "dismissed",
): Promise<{ ok: true; updated: number } | { ok: false; error: string }> {
  const url = `${origin}/api/director/cards/bulk`;

  try {
    const res = await fetch(url, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
      },
      cache: "no-store",
      body: JSON.stringify({ family, status }),
    });

    const text = await res.text();

    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const message =
        json && typeof json === "object" && "error" in (json as any)
          ? safeStr((json as any).error) ||
            `Operazione non riuscita (codice ${res.status})`
          : `Operazione non riuscita (codice ${res.status})`;

      return { ok: false, error: message };
    }

    const updated =
      json && typeof json === "object" && "updated" in (json as any)
        ? clampInt(asNumber((json as any).updated), 0, 1_000_000)
        : 0;

    return { ok: true, updated };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Operazione non riuscita";
    return { ok: false, error: msg };
  }
}

function normalizeLooseText(value: unknown): string {
  return safeStr(value)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function looksTechnicalDirectorText(value: unknown): boolean {
  const raw = safeStr(value).trim();
  if (!raw) return true;

  const normalized = normalizeLooseText(raw);

  return (
    raw.includes("{") ||
    raw.includes("}") ||
    raw.includes("[") ||
    raw.includes("]") ||
    raw.includes("ops_") ||
    /[a-z]+_[a-z]+/.test(raw) ||
    normalized.includes("rule runner stub") ||
    normalized.includes("execution log skipped") ||
    normalized.includes("schema mismatch") ||
    normalized.includes("manual legacy lab run") ||
    normalized.includes("playbook") ||
    normalized.includes("rule") ||
    normalized.includes("execution") ||
    normalized.includes("verifica operativa completata") ||
    normalized.includes("controllo operativo eseguito automaticamente") ||
    normalized.includes("apri il dettaglio per verificare")
  );
}

function humanizeDirectorToken(value: unknown): string {
  const raw = safeStr(value).trim();
  if (!raw) return "";

  const cleaned = raw
    .replace(/[|:_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  if (!cleaned || looksTechnicalDirectorText(cleaned)) return "";
  return cleaned;
}

function capitalizeItalian(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function mapRuleActionToRestaurantLabel(action: unknown): string {
  const normalized = normalizeLooseText(action).replace(/\s+/g, "_");

  if (!normalized) return "";
  if (normalized === "haccp_opening") return "controllo HACCP di apertura";
  if (normalized === "haccp_temps") return "controllo temperature HACCP";
  if (normalized === "haccp_closing") return "controllo HACCP di chiusura";

  return humanizeDirectorToken(action);
}

function readDirectorEvidenceValue(card: DirectorCard, key: string): string {
  const items = asArray<unknown>(card.evidence_json ?? card.evidence ?? []);

  for (const item of items) {
    const record = asRecord(item);
    const value = asRecord(record?.value);
    const found = safeStr(value?.[key]).trim();
    if (found) return found;
  }

  return "";
}

function parseRuleExecutionCard(card: DirectorCard | null | undefined) {
  const payload = asRecord(card?.payload_json);
  const evidenceItems = asArray<unknown>(card?.evidence_json);
  const firstEvidence = asRecord(evidenceItems[0]);
  const evidenceRule = asRecord(firstEvidence?.rule);
  const evidenceResult = asRecord(firstEvidence?.result);
  const manual = asRecord(payload?.manual);

  const payloadKind = safeStr(payload?.kind).trim().toLowerCase();
  const evidenceKind = safeStr(firstEvidence?.kind).trim().toLowerCase();
  const isRuleExecution =
    payloadKind === "ops_rule_execution" ||
    evidenceKind === "ops_rule_execution";

  if (!isRuleExecution) return null;

  const actionLabel =
    mapRuleActionToRestaurantLabel(payload?.action) ||
    mapRuleActionToRestaurantLabel(evidenceRule?.action);

  const sectionLabel =
    humanizeDirectorToken(evidenceRule?.section) ||
    humanizeDirectorToken(card?.area_id);

  const readableTitle = !looksTechnicalDirectorText(card?.title)
    ? safeStr(card?.title).trim().toLowerCase()
    : "";

  const manualSearchRaw = safeStr(manual?.search).trim();
  const manualSearch = looksTechnicalDirectorText(manualSearchRaw)
    ? ""
    : humanizeDirectorToken(manualSearchRaw);

  const focus =
    actionLabel ||
    sectionLabel ||
    readableTitle ||
    manualSearch ||
    "un controllo operativo del turno";

  const noteRaw =
    safeStr(card?.reason).trim() ||
    safeStr(evidenceResult?.note).trim() ||
    safeStr(firstEvidence?.note).trim();

  const note = looksTechnicalDirectorText(noteRaw)
    ? "Il sistema ha lasciato questo punto in evidenza per non farlo scivolare durante il turno."
    : noteRaw;

  const cta = asRecord(card?.cta_json);

  return {
    focus,
    note,
    sectionLabel,
    manualHref: safeStr(manual?.url).trim() || safeStr(cta?.href).trim(),
  };
}

function getDirectorCardDisplay(card: DirectorCard | null | undefined) {
  const parsedRule = parseRuleExecutionCard(card);

  if (!parsedRule) {
    return {
      title: safeStr(card?.title) || "Segnalazione",
      summary: safeStr(card?.summary) || safeStr(card?.message) || "—",
      reason: safeStr(card?.reason),
    };
  }

  return {
    title: `Da verificare: ${capitalizeItalian(parsedRule.focus)}`,
    summary: `Serve un controllo rapido su ${parsedRule.focus}. Qui devi capire subito se il punto e a posto o se va ripreso.`,
    reason: parsedRule.note,
  };
}

function JsonBlock({ value }: { value: unknown }) {
  const s = (() => {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  })();

  return (
    <pre className="mt-2 overflow-auto rounded-2xl border border-white/10 bg-black/30 p-3 text-[12px] leading-5 text-white/75">
      {s}
    </pre>
  );
}

function CardRow({ c, selectedId }: { c: DirectorCard; selectedId: string }) {
  const id = safeStr(c.id);
  const display = getDirectorCardDisplay(c);
  const title = display.title || "Segnalazione";
  const summary = display.summary;
  const statusRaw = safeStr(c.status) || "—";
  const createdAt = fmtDateTimeIT(c.created_at);
  const p = clampInt(asNumber(c.priority), 0, 100);
  const bucket = prioBucketFromPriority(p);
  const selected = selectedId && selectedId === id;

  return (
    <Link
      href={`/admin/director?card=${encodeURIComponent(id)}`}
      className={[
        "block rounded-2xl border px-4 py-3 transition",
        "border-white/10 bg-white/5 hover:bg-white/7",
        selected ? "ring-2 ring-white/20" : "",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">
            {title}
          </div>
          <div className="mt-1 line-clamp-2 text-xs text-white/70">
            {summary || "—"}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <span
              className={[
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                prioBadgeClass(bucket),
              ].join(" ")}
              title={`priorità: ${p}/100`}
            >
              {labelPrioBucket(bucket)}
            </span>
            <span
              className={[
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                statusBadgeClass(statusRaw),
              ].join(" ")}
            >
              {labelStatus(statusRaw)}
            </span>
          </div>
          <div className="text-[11px] text-white/50">{createdAt}</div>
        </div>
      </div>
    </Link>
  );
}

function CtaBlock({ value }: { value: unknown }) {
  const single = asRecord(value);
  const list =
    single && safeStr(single.type)
      ? [single]
      : (asArray<unknown>(value)
          .map((item) => asRecord(item))
          .filter(Boolean) as Record<string, unknown>[]);

  if (!list.length) {
    return <JsonBlock value={value} />;
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      {list.map((item, index) => {
        const href = safeStr(item.href).trim();
        const label = safeStr(item.label).trim() || "Apri";
        const hint = safeStr(item.hint).trim();

        return (
          <div
            key={`${label}-${href}-${index}`}
            className="rounded-2xl border border-white/10 bg-black/20 p-3"
          >
            {href ? (
              <Link
                href={href}
                className="text-sm font-medium text-white hover:text-white/80"
              >
                {label}
              </Link>
            ) : (
              <div className="text-sm font-medium text-white">{label}</div>
            )}
            {hint ? (
              <div className="mt-1 text-xs text-white/55">{hint}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function RuleExecutionReadableBlock({ card }: { card: DirectorCard }) {
  const parsed = parseRuleExecutionCard(card);
  if (!parsed) return null;

  return (
    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
        <div className="text-xs text-white/50">Dove guardare adesso</div>
        <div className="mt-1 text-sm font-medium text-white">
          {capitalizeItalian(parsed.focus)}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
        <div className="text-xs text-white/50">Prossimo passo</div>
        <div className="mt-1 text-sm font-medium text-white">
          {parsed.manualHref
            ? "Apri il manuale e verifica il passaggio segnato."
            : "Controlla il punto segnalato e chiudi la verifica."}
        </div>
      </div>

      {parsed.sectionLabel ? (
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="text-xs text-white/50">Area da presidiare</div>
          <div className="mt-1 text-sm font-medium text-white">
            {capitalizeItalian(parsed.sectionLabel)}
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
        <div className="text-xs text-white/50">Perche lo vedi qui</div>
        <div className="mt-1 text-sm text-white/80">{parsed.note}</div>
      </div>
    </div>
  );
}

function RuleExecutionMetaBlock({ card }: { card: DirectorCard }) {
  const parsed = parseRuleExecutionCard(card);
  if (!parsed) return null;

  return (
    <div className="mt-6">
      <div className="text-sm font-semibold">Riferimenti scheda</div>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Data di riferimento</div>
          <div className="mt-1 break-all">
            {formatDateOnlyIT(card.related_date)}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Priorità</div>
          <div className="mt-1 break-all">
            {labelPrioBucket(
              prioBucketFromPriority(clampInt(asNumber(card.priority), 0, 100)),
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Stato</div>
          <div className="mt-1 break-all">
            {labelStatus(safeStr(card.status) || "—")}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Manuale operativo</div>
          <div className="mt-1 break-all">
            {parsed.manualHref ? (
              <Link
                href={parsed.manualHref}
                className="text-white hover:text-white/80"
              >
                Apri il passaggio collegato
              </Link>
            ) : (
              "Non collegato"
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DirectorReadableEvidenceBlock({ card }: { card: DirectorCard }) {
  const family = getDirectorCardFamily(card);
  const serviceDate =
    safeStr(card.related_date).trim() ||
    readDirectorEvidenceValue(card, "service_date");
  const label = readDirectorEvidenceValue(card, "label");

  if (family === "shift_open_briefing") {
    return (
      <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-4">
        <div className="text-sm leading-6 text-white/80">
          Questa segnalazione nasce dal turno di oggi.
        </div>

        <div className="mt-3 text-sm leading-6 text-white/70">
          Serve un briefing rapido prima dell’avvio del servizio, per allineare
          la squadra su priorità, reparti e criticità già note.
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-white/50">Turno collegato</div>
            <div className="mt-1 text-sm font-medium text-white">
              {label || "Turno di oggi"}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-white/50">Data servizio</div>
            <div className="mt-1 text-sm font-medium text-white">
              {formatDateOnlyIT(serviceDate)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (family === "event_inquiry_confirmed") {
    return (
      <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-4">
        <div className="text-sm leading-6 text-white/80">
          Questa segnalazione nasce da una richiesta evento confermata.
        </div>

        <div className="mt-3 text-sm leading-6 text-white/70">
          Serve trasformarla in lavoro operativo: menu, reparti coinvolti,
          preparazioni, servizio e passaggi da non dimenticare.
        </div>

        {serviceDate ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-white/50">Data di riferimento</div>
            <div className="mt-1 text-sm font-medium text-white">
              {formatDateOnlyIT(serviceDate)}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="text-sm leading-6 text-white/80">
        Questa segnalazione è stata tenuta in evidenza perché può incidere sul
        servizio.
      </div>

      <div className="mt-3 text-sm leading-6 text-white/70">
        Controlla il motivo, scegli l’azione rapida più adatta e chiudila quando
        non serve più tenerla in vista.
      </div>
    </div>
  );
}

function DirectorReadableReferenceBlock({ card }: { card: DirectorCard }) {
  const p = clampInt(asNumber(card.priority), 0, 100);
  const serviceDate = safeStr(card.related_date).trim();

  return (
    <div className="mt-6">
      <div className="text-sm font-semibold">Riferimenti scheda</div>

      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Data di riferimento</div>
          <div className="mt-1">
            {serviceDate ? formatDateOnlyIT(serviceDate) : "oggi"}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Priorità</div>
          <div className="mt-1">
            {labelPrioBucket(prioBucketFromPriority(p))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Stato</div>
          <div className="mt-1">{labelStatus(safeStr(card.status) || "—")}</div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
          <div className="text-white/50">Ultimo aggiornamento</div>
          <div className="mt-1">{fmtDateTimeIT(card.updated_at)}</div>
        </div>
      </div>
    </div>
  );
}

function buildServiceStartHaccpLabel(
  summary: DirectorServiceStartSummary,
): string {
  const checklistStatus = safeStr(summary.haccpChecklistStatus)
    .trim()
    .toLowerCase();

  if (summary.haccpOutOfRangeAssetCount > 0) {
    return summary.haccpOutOfRangeAssetCount === 1
      ? "1 asset fuori range in apertura"
      : `${summary.haccpOutOfRangeAssetCount} asset fuori range in apertura`;
  }

  if (summary.haccpMissingAssetCount > 0) {
    return summary.haccpMissingAssetCount === 1
      ? "1 temperatura ancora mancante"
      : `${summary.haccpMissingAssetCount} temperature ancora mancanti`;
  }

  if (checklistStatus === "completed") {
    return "Checklist apertura chiusa";
  }

  if (checklistStatus) {
    return "Checklist apertura da chiudere";
  }

  return "Non registrato";
}

function ServiceStartSummaryBlock({
  summary,
  serviceDate,
}: {
  summary: DirectorServiceStartSummary | null | undefined;
  serviceDate: string;
}) {
  if (!summary?.hasSignal) return null;

  const openingLabel =
    summary.openingStatus === "con_anomalie"
      ? "Con anomalie"
      : summary.openingStatus === "regolare"
        ? "Regolare"
        : "Non registrato";

  const checksLabel =
    summary.totalDirectorChecks > 0
      ? `${summary.completedDirectorChecks}/${summary.totalDirectorChecks}`
      : "Non registrato";

  const toolsLabel =
    summary.toolKoCount > 0
      ? summary.toolKoCount === 1
        ? "1 criticita tracciata"
        : `${summary.toolKoCount} criticita tracciate`
      : summary.totalToolChecks > 0
        ? "Tutto confermato"
        : "Non registrato";

  return (
    <div className="mt-6 rounded-2xl border border-emerald-500/20 bg-emerald-500/8 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white">
            Avvio servizio
          </div>
          <div className="mt-1 text-xs text-white/60">
            Quadro rapido dell&apos;apertura del {serviceDate}
          </div>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 ring-1 ring-white/10">
          Start Wizard
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="text-xs text-white/50">Stato apertura</div>
          <div className="mt-1 text-sm font-medium text-white">
            {openingLabel}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="text-xs text-white/50">Controlli chiusi</div>
          <div className="mt-1 text-sm font-medium text-white">
            {checksLabel}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="text-xs text-white/50">Strumenti</div>
          <div className="mt-1 text-sm font-medium text-white">
            {toolsLabel}
          </div>
          {summary.totalToolChecks > 0 ? (
            <div className="mt-1 text-xs text-white/55">
              verifiche chiuse: {summary.answeredToolChecks}/
              {summary.totalToolChecks}
            </div>
          ) : null}
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="text-xs text-white/50">HACCP apertura</div>
          <div className="mt-1 text-sm font-medium text-white">
            {buildServiceStartHaccpLabel(summary)}
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function DirectorPage({ searchParams }: DirectorPageProps) {
  const sp = searchParams ? await searchParams : undefined;

  const ckStore = await cookies();
  const cookieHeader = ckStore.toString();

  const h = await headers();
  const origin = buildOriginFromHeaders(h);

  const selectedId = safeStr(sp?.card);
  const q = safeStr(sp?.q).trim();
  const statusFilter = safeStr(sp?.status).trim();
  const prioFilter = safeStr(sp?.prio).trim().toLowerCase();
  const view = safeStr(sp?.view).trim().toLowerCase();

  async function actionSetStatus(formData: FormData) {
    "use server";

    const cardId = safeStr(formData.get("card_id")).trim();
    const next = safeStr(formData.get("next_status")).trim() as
      | "ack"
      | "done"
      | "dismissed";

    if (
      !cardId ||
      (next !== "ack" && next !== "done" && next !== "dismissed")
    ) {
      redirect("/admin/director");
    }

    const ckS = await cookies();
    const ckH = ckS.toString();
    const hh = await headers();
    const org = buildOriginFromHeaders(hh);

    const r = await patchCardStatus(org, ckH, cardId, next);

    if (!r.ok) {
      const url = `/admin/director?card=${encodeURIComponent(
        cardId,
      )}&err=${encodeURIComponent(r.error)}`;
      redirect(url);
    }

    redirect(`/admin/director?card=${encodeURIComponent(cardId)}&ok=1`);
  }

  async function actionBulkDismissFamily(formData: FormData) {
    "use server";

    const family = safeStr(formData.get("family")).trim() as DirectorCardFamily;
    const currentCardId = safeStr(formData.get("card_id")).trim();

    if (
      family !== "shift_open_briefing" &&
      family !== "event_inquiry_confirmed"
    ) {
      redirect(
        currentCardId
          ? `/admin/director?card=${encodeURIComponent(currentCardId)}`
          : "/admin/director",
      );
    }

    const ckS = await cookies();
    const ckH = ckS.toString();
    const hh = await headers();
    const org = buildOriginFromHeaders(hh);

    const result = await patchCardsBulkStatus(org, ckH, family, "dismissed");

    if (!result.ok) {
      const url = currentCardId
        ? `/admin/director?card=${encodeURIComponent(
            currentCardId,
          )}&err=${encodeURIComponent(result.error)}`
        : `/admin/director?err=${encodeURIComponent(result.error)}`;
      redirect(url);
    }

    const params = new URLSearchParams();
    params.set("ok", "1");
    params.set("bulk", String(result.updated));
    if (currentCardId) params.set("card", currentCardId);

    redirect(`/admin/director?${params.toString()}`);
  }

  const okMsg = safeStr(sp?.ok);
  const errMsg = safeStr(sp?.err);
  const bulkUpdated = clampInt(asNumber(sp?.bulk), 0, 1_000_000);

  const listRes = await fetchJSON<any>(
    origin,
    cookieHeader,
    "/api/director/cards",
  );

  const itemsRaw = listRes.ok ? (listRes.data as any) : null;
  const cards = listRes.ok
    ? asArray<DirectorCard>(
        itemsRaw && typeof itemsRaw === "object" && "items" in itemsRaw
          ? (itemsRaw as any).items
          : itemsRaw,
      )
    : [];

  const filtered = cards
    .filter((c) => {
      const title = (safeStr(c.title) || "").toLowerCase();
      const sum = (safeStr(c.summary) || safeStr(c.message) || "").toLowerCase();
      const st = (safeStr(c.status) || "").toLowerCase();
      const p = clampInt(asNumber(c.priority), 0, 100);
      const bucket = prioBucketFromPriority(p);

      if (view === "watch") {
        const isNew = st === "open";
        const isUrgent = p >= 80;
        if (!isNew && !isUrgent) return false;
      } else {
        if (statusFilter && st !== statusFilter.toLowerCase()) return false;
        if (prioFilter && bucket !== prioFilter) return false;
      }

      if (q) {
        const qq = q.toLowerCase();
        if (
          !title.includes(qq) &&
          !sum.includes(qq) &&
          !safeStr(c.id).toLowerCase().includes(qq)
        ) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      const pa = clampInt(asNumber(a.priority), 0, 100);
      const pb = clampInt(asNumber(b.priority), 0, 100);

      const sa = (safeStr(a.status) || "").toLowerCase();
      const sb = (safeStr(b.status) || "").toLowerCase();

      const rankStatus = (s: string) => {
        if (s === "open") return 0;
        if (s === "ack") return 1;
        if (s === "done") return 2;
        if (s === "dismissed") return 3;
        return 9;
      };

      if (pa !== pb) return pb - pa;

      const ra = rankStatus(sa);
      const rb = rankStatus(sb);
      if (ra !== rb) return ra - rb;

      const ua = safeStr(a.updated_at);
      const ub = safeStr(b.updated_at);
      if (ua && ub) return ub.localeCompare(ua);

      return 0;
    });

  const detailRes = selectedId
    ? await fetchJSON<DirectorCard>(
        origin,
        cookieHeader,
        `/api/director/cards/${encodeURIComponent(selectedId)}`,
      )
    : null;

  const selected = detailRes && detailRes.ok
    ? (detailRes.data as DirectorCard)
    : null;

  const selectedServiceDate = safeStr(selected?.related_date).trim();
  const selectedRestaurantId = safeStr(selected?.restaurant_id).trim();

  const directorContextRes =
    selectedServiceDate && selectedRestaurantId
      ? await fetchJSON<DirectorContextSnapshot>(
          origin,
          cookieHeader,
          `/api/director2030/context?date=${encodeURIComponent(
            selectedServiceDate,
          )}`,
          { "x-tenant-id": selectedRestaurantId },
        )
      : null;

  const directorContext =
    directorContextRes && directorContextRes.ok
      ? (directorContextRes.data as DirectorContextSnapshot)
      : null;

  const filtersAreCombined = view !== "watch" && !!statusFilter && !!prioFilter;
  const selectedFamily = getDirectorCardFamily(selected);

  const activeFamilyCount = selectedFamily
    ? cards.filter((card) => {
        const status = safeStr(card.status).trim().toLowerCase();
        return (
          directorCardMatchesFamily(card, selectedFamily) &&
          (status === "open" || status === "ack")
        );
      }).length
    : 0;

  const selectCls =
    "rounded-xl border border-white/20 bg-zinc-900/75 px-3 py-2 text-sm text-white outline-none " +
    "focus:border-white/40 focus:bg-zinc-900/95";

  const inputCls =
    "col-span-1 rounded-xl border border-white/20 bg-zinc-900/65 px-3 py-2 text-sm text-white " +
    "placeholder:text-white/55 outline-none focus:border-white/40 focus:bg-zinc-900/90 sm:col-span-3";

  const buttonCls =
    "rounded-xl border border-white/15 bg-white/12 px-3 py-2 text-sm font-medium text-white hover:bg-white/18";

  const totalUrgent = cards.filter(
    (c) => clampInt(asNumber(c.priority), 0, 100) >= 80,
  ).length;

  const totalNew = cards.filter(
    (c) => (safeStr(c.status) || "").toLowerCase() === "open",
  ).length;

  return (
    <div className="min-h-[calc(100vh-0px)] bg-zinc-950 text-white">
      <DirectorAutoRefresh />
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-col gap-2">
          <div className="text-xl font-semibold tracking-tight">
            Centro Direzione
          </div>
          <div className="text-sm text-white/60">
            Segnalazioni operative generate automaticamente, ordinate e
            tracciate.
          </div>
        </div>

        {okMsg ? (
          <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
            {bulkUpdated > 0
              ? `Aggiornamento salvato. Card archiviate in blocco: ${bulkUpdated}.`
              : "Aggiornamento salvato."}
          </div>
        ) : null}

        {errMsg ? (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
            Operazione non riuscita:{" "}
            <span className="text-red-100/80">{errMsg}</span>
          </div>
        ) : null}

        {!listRes.ok ? (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
            <div className="font-semibold">
              Impossibile caricare le segnalazioni
            </div>
            <div className="mt-1 text-red-100/80">
              {"status" in listRes && listRes.status
                ? `Codice ${(listRes as any).status}: `
                : ""}
              {"error" in listRes && (listRes as any).error
                ? (listRes as any).error
                : "Errore"}
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[420px_1fr]">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold">Elenco</div>
              <div className="text-xs text-white/60">
                {filtered.length} / {cards.length} •{" "}
                <span className="text-white/75">Nuove</span>: {totalNew} •{" "}
                <span className="text-white/75">Urgenti</span>: {totalUrgent}
              </div>
            </div>

            <form
              className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3"
              action="/admin/director"
              method="get"
            >
              <input
                name="q"
                defaultValue={q}
                placeholder="Cerca..."
                className={inputCls}
              />

              <select
                name="view"
                defaultValue={view}
                className={selectCls}
                title="Vista rapida"
              >
                <option value="">Vista: normale</option>
                <option value="watch">Da vedere (Nuovo + Urgente)</option>
              </select>

              <select
                name="status"
                defaultValue={statusFilter}
                className={selectCls}
                disabled={view === "watch"}
                title={
                  view === "watch"
                    ? "Disattivato: usa 'Da vedere'"
                    : "Filtra per stato"
                }
              >
                <option value="">Stato: tutti</option>
                <option value="open">Nuovo</option>
                <option value="ack">Preso in carico</option>
                <option value="done">Risolto</option>
                <option value="dismissed">Archiviato</option>
              </select>

              <select
                name="prio"
                defaultValue={prioFilter}
                className={selectCls}
                disabled={view === "watch"}
                title={
                  view === "watch"
                    ? "Disattivato: usa 'Da vedere'"
                    : "Filtra per priorità"
                }
              >
                <option value="">Priorità: tutte</option>
                <option value="u">Urgente</option>
                <option value="w">Attenzione</option>
                <option value="i">Info</option>
              </select>

              <button type="submit" className={buttonCls}>
                Applica
              </button>
            </form>

            {filtersAreCombined ? (
              <div className="mt-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-white/70">
                Nota: stai filtrando{" "}
                <span className="text-white/85">Stato</span> e{" "}
                <span className="text-white/85">Priorità</span> insieme. Qui
                l’elenco mostra solo chi rispetta{" "}
                <span className="text-white/85">entrambi</span>. Se vuoi la
                lista “da attenzionare” in blocco, usa{" "}
                <span className="text-white/85">
                  Da vedere (Nuovo + Urgente)
                </span>
                .
              </div>
            ) : null}

            <div className="mt-4 flex flex-col gap-2">
              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                  Nessuna segnalazione trovata.
                </div>
              ) : (
                filtered.map((c) => (
                  <CardRow
                    key={safeStr(c.id)}
                    c={c}
                    selectedId={selectedId}
                  />
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold">Scheda</div>
              {selectedId ? (
                <Link
                  href="/admin/director"
                  className="text-xs text-white/60 hover:text-white"
                >
                  azzera selezione
                </Link>
              ) : (
                <span className="text-xs text-white/40">
                  seleziona una segnalazione
                </span>
              )}
            </div>

            {selectedId && detailRes && !detailRes.ok ? (
              <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
                <div className="font-semibold">
                  Impossibile aprire la scheda
                </div>
                <div className="mt-1 text-red-100/80">
                  {(detailRes as any).status
                    ? `Codice ${(detailRes as any).status}: `
                    : ""}
                  {(detailRes as any).error}
                </div>
              </div>
            ) : null}

            {!selectedId ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                Seleziona una segnalazione dall’elenco per vedere i dettagli e
                gestirla.
              </div>
            ) : selected ? (
              <div className="mt-4">
                {(() => {
                  const display = getDirectorCardDisplay(selected);

                  return (
                    <div className="flex flex-col gap-2">
                      <div className="text-lg font-semibold">
                        {display.title || "Segnalazione"}
                      </div>
                      <div className="text-sm text-white/70">
                        {display.summary || "—"}
                      </div>

                      {display.reason ? (
                        <div className="text-sm text-white/60">
                          <span className="text-white/75">Motivo:</span>{" "}
                          {display.reason}
                        </div>
                      ) : null}

                      <div className="mt-2 flex flex-wrap gap-2">
                        {(() => {
                          const p = clampInt(
                            asNumber(selected.priority),
                            0,
                            100,
                          );
                          const bucket = prioBucketFromPriority(p);

                          return (
                            <span
                              className={[
                                "rounded-full px-3 py-1 text-xs font-medium",
                                prioBadgeClass(bucket),
                              ].join(" ")}
                            >
                              priorità: {labelPrioBucket(bucket)} ({p}/100)
                            </span>
                          );
                        })()}

                        <span
                          className={[
                            "rounded-full px-3 py-1 text-xs font-medium",
                            statusBadgeClass(safeStr(selected.status) || "—"),
                          ].join(" ")}
                        >
                          stato: {labelStatus(safeStr(selected.status) || "—")}
                        </span>

                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 ring-1 ring-white/10">
                          creata: {fmtDateTimeIT(selected.created_at)}
                        </span>

                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 ring-1 ring-white/10">
                          aggiornata: {fmtDateTimeIT(selected.updated_at)}
                        </span>
                      </div>

                      <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <div className="text-sm font-semibold">
                          Azioni rapide
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <form action={actionSetStatus}>
                            <input
                              type="hidden"
                              name="card_id"
                              value={safeStr(selected.id)}
                            />
                            <input
                              type="hidden"
                              name="next_status"
                              value="ack"
                            />
                            <button type="submit" className={buttonCls}>
                              Preso in carico
                            </button>
                          </form>

                          <form action={actionSetStatus}>
                            <input
                              type="hidden"
                              name="card_id"
                              value={safeStr(selected.id)}
                            />
                            <input
                              type="hidden"
                              name="next_status"
                              value="done"
                            />
                            <button type="submit" className={buttonCls}>
                              Risolto
                            </button>
                          </form>

                          <form action={actionSetStatus}>
                            <input
                              type="hidden"
                              name="card_id"
                              value={safeStr(selected.id)}
                            />
                            <input
                              type="hidden"
                              name="next_status"
                              value="dismissed"
                            />
                            <button type="submit" className={buttonCls}>
                              Archiviato
                            </button>
                          </form>

                          {selectedFamily && activeFamilyCount > 0 ? (
                            <form action={actionBulkDismissFamily}>
                              <input
                                type="hidden"
                                name="card_id"
                                value={safeStr(selected.id)}
                              />
                              <input
                                type="hidden"
                                name="family"
                                value={selectedFamily}
                              />
                              <button
                                type="submit"
                                className="rounded-xl border border-amber-400/25 bg-amber-500/12 px-3 py-2 text-sm font-medium text-amber-100 hover:bg-amber-500/18"
                              >
                                Archivia tutti i{" "}
                                {directorCardFamilyLabel(selectedFamily)} (
                                {activeFamilyCount})
                              </button>
                            </form>
                          ) : null}
                        </div>

                        <div className="mt-2 text-xs text-white/60">
                          “Preso in carico” quando lo prendi tu, “Risolto”
                          quando chiudi, “Archiviato” quando non serve più
                          tenerlo in vista.
                        </div>

                        {selectedFamily ? (
                          <div className="mt-2 text-xs text-white/50">
                            Azione bulk disponibile solo per tipologie
                            riconosciute dal server. In questa fase è attiva
                            sui {directorCardFamilyLabel(selectedFamily)}.
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })()}

                <div className="mt-6">
                  <ServiceStartSummaryBlock
                    summary={directorContext?.service_start}
                    serviceDate={
                      safeStr(directorContext?.service_date) ||
                      safeStr(selected.related_date) ||
                      "oggi"
                    }
                  />
                </div>

                <div className="mt-6">
                  <div className="text-sm font-semibold">
                    Dettagli operativi
                  </div>
                  {parseRuleExecutionCard(selected) ? (
                    <RuleExecutionReadableBlock card={selected} />
                  ) : (
                    <DirectorReadableEvidenceBlock card={selected} />
                  )}
                </div>

                <div className="mt-6">
                  <div className="text-sm font-semibold">
                    Azioni suggerite
                  </div>
                  <CtaBlock value={selected.cta_json ?? selected.cta ?? []} />
                </div>

                {parseRuleExecutionCard(selected) ? (
                  <RuleExecutionMetaBlock card={selected} />
                ) : (
                  <DirectorReadableReferenceBlock card={selected} />
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                —
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
