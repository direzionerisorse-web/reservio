/// <reference lib="deno.ns" />

// ops-director-notifier (Edge Function)
// Scopo: inviare notifiche quando esistono Director Cards attive.
// Enterprise 2030 rules:
// - Multi-tenant: restaurant_ai_config.notify_channels (jsonb)
// - Fallback env (dev only): TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID
// - Reliability: mai 502 (best-effort su fetch/insert)
// - Dedup + cooldown per-tenant
// - POLICY: NOTIFICA SOLO warn + critical (info resta solo UI)
import {
  computeRankScore,
  extractImpactConfidenceFromCard,
} from "../_shared/director_severity_model_v1.ts";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

type TelegramChannel = {
  type: "telegram";
  enabled?: boolean;
  bot_token?: string;
  chat_id?: string;

  // (optional) per-tenant cooldown tuning (seconds)
  cooldown_critical_sec?: number; // critical
  cooldown_warn_sec?: number; // warn
  cooldown_info_sec?: number; // info (kept for compatibility, but we won't notify info)
};

type WhatsappChannel = {
  type: "whatsapp";
  enabled?: boolean;
  phone?: string;
};

type NotifyChannel = TelegramChannel | WhatsappChannel;

type CardSeverity = "info" | "warn" | "critical";

type CardsRow = {
  id: string;
  status: string;
  severity: CardSeverity | null;
  priority: number | null; // legacy
  priority_score: number | null;
  category: string | null;
  related_date: string | null;
  dedup_key: string | null;
  title: string | null;
  summary: string | null;
  cta_json: Json | null;
  created_at: string;
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function asBool(v: unknown, fallback = false): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (["1", "true", "yes", "y", "on"].includes(s)) return true;
    if (["0", "false", "no", "n", "off"].includes(s)) return false;
  }
  return fallback;
}

function asNonEmptyString(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  return s ? s : undefined;
}

function safeStr(v: unknown, maxLen = 4000): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen - 1).trimEnd() + "…" : s;
}

function maskToken(t?: string): string | null {
  if (!t) return null;
  const s = t.trim();
  if (s.length <= 10) return "***";
  return `${s.slice(0, 6)}…${s.slice(-4)}`;
}

function normalizeBaseUrl(raw: string | null): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) return null;
  return s.replace(/\/+$/, "");
}

function pickBestBaseUrl(req: Request): string | null {
  // Priority:
  // 1) header x-base-url (gateway)
  // 2) query param baseUrl (gateway)
  // 3) nothing (fallback: links stay relative / omitted)
  const h = normalizeBaseUrl(req.headers.get("x-base-url"));
  if (h) return h;

  try {
    const u = new URL(req.url);
    const q = normalizeBaseUrl(u.searchParams.get("baseUrl"));
    if (q) return q;
  } catch {
    // ignore
  }

  return null;
}

function absolutizeHref(baseUrl: string | null, href: string): string {
  const h = (href ?? "").trim();
  if (!h) return "";
  if (/^https?:\/\//i.test(h)) return h;

  if (!baseUrl) return h;

  if (h.startsWith("/")) return `${baseUrl}${h}`;
  return `${baseUrl}/${h}`;
}

function normalizeNotifyChannels(raw: unknown): NotifyChannel[] {
  // Support BOTH formats:
  // A) array: [{type:"telegram",...}]
  // B) object: { telegram:{...}, whatsapp:{...} }
  if (!raw) return [];

  const out: NotifyChannel[] = [];

  if (Array.isArray(raw)) {
    for (const it of raw) {
      const ch = (it ?? {}) as Record<string, unknown>;
      const t = asNonEmptyString(ch.type);
      if (t === "telegram") {
        out.push({
          type: "telegram",
          enabled: asBool(ch.enabled, true),
          bot_token: asNonEmptyString(ch.bot_token),
          chat_id: asNonEmptyString(ch.chat_id),
          cooldown_critical_sec:
            typeof ch.cooldown_critical_sec === "number"
              ? ch.cooldown_critical_sec
              : undefined,
          cooldown_warn_sec:
            typeof ch.cooldown_warn_sec === "number"
              ? ch.cooldown_warn_sec
              : undefined,
          cooldown_info_sec:
            typeof ch.cooldown_info_sec === "number"
              ? ch.cooldown_info_sec
              : undefined,
        });
      } else if (t === "whatsapp") {
        out.push({
          type: "whatsapp",
          enabled: asBool(ch.enabled, false),
          phone: asNonEmptyString(ch.phone),
        });
      }
    }
    return out;
  }

  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const tgRaw = obj.telegram;
    if (tgRaw && typeof tgRaw === "object") {
      const tg = tgRaw as Record<string, unknown>;
      out.push({
        type: "telegram",
        enabled: asBool(tg.enabled, true),
        bot_token: asNonEmptyString(tg.bot_token),
        chat_id: asNonEmptyString(tg.chat_id),
        cooldown_critical_sec:
          typeof tg.cooldown_critical_sec === "number"
            ? tg.cooldown_critical_sec
            : undefined,
        cooldown_warn_sec:
          typeof tg.cooldown_warn_sec === "number"
            ? tg.cooldown_warn_sec
            : undefined,
        cooldown_info_sec:
          typeof tg.cooldown_info_sec === "number"
            ? tg.cooldown_info_sec
            : undefined,
      });
    }
    const waRaw = obj.whatsapp;
    if (waRaw && typeof waRaw === "object") {
      const wa = waRaw as Record<string, unknown>;
      out.push({
        type: "whatsapp",
        enabled: asBool(wa.enabled, false),
        phone: asNonEmptyString(wa.phone),
      });
    }
    return out;
  }

  return out;
}

function pickTelegramConfig(channels: NotifyChannel[]) {
  const tg = channels.find((c) => c.type === "telegram") as
    | TelegramChannel
    | undefined;

  const envToken =
    Deno.env.get("TELEGRAM_BOT_TOKEN") ??
    Deno.env.get("BOTFATHER_TOKEN") ??
    undefined;

  const envChatId =
    Deno.env.get("TELEGRAM_CHAT_ID") ??
    Deno.env.get("BOTFATHER_CHAT_ID") ??
    undefined;

  const dbToken = tg?.bot_token;
  const dbChat = tg?.chat_id;

  const bot_token = dbToken ?? envToken;
  const chat_id = dbChat ?? envChatId;

  const source = dbToken || dbChat ? "db" : "env";

  // Default cooldowns:
  // critical: 2 min, warn: 5 min, info: 12 min (info not notified, but kept for completeness)
  const cooldown_critical_sec = Number.isFinite(
    tg?.cooldown_critical_sec ?? NaN,
  )
    ? Math.max(0, Math.floor(tg!.cooldown_critical_sec!))
    : 120;

  const cooldown_warn_sec = Number.isFinite(tg?.cooldown_warn_sec ?? NaN)
    ? Math.max(0, Math.floor(tg!.cooldown_warn_sec!))
    : 300;

  const cooldown_info_sec = Number.isFinite(tg?.cooldown_info_sec ?? NaN)
    ? Math.max(0, Math.floor(tg!.cooldown_info_sec!))
    : 720;

  return {
    enabled: tg?.enabled ?? true,
    bot_token,
    chat_id,
    source,
    cooldown_critical_sec,
    cooldown_warn_sec,
    cooldown_info_sec,
  } as const;
}

function applyGatewayTelegramOverrides(
  channels: NotifyChannel[],
  req: Request,
): NotifyChannel[] {
  const chatId = asNonEmptyString(req.headers.get("x-telegram-chat-id"));
  if (!chatId) return channels;

  const next = [...channels];
  let tg = next.find((c) => c.type === "telegram") as
    | TelegramChannel
    | undefined;

  if (!tg) {
    tg = { type: "telegram", enabled: true };
    next.unshift(tg);
  }

  tg.enabled = tg.enabled ?? true;
  tg.chat_id = tg.chat_id ?? chatId;
  return next;
}

function normalizePhoneE164ish(phone: string): string | null {
  const s = (phone ?? "").trim();
  if (!s) return null;
  const digits = s.replace(/[^\d]/g, "");
  if (!digits) return null;
  return digits;
}

function pickWhatsappConfig(channels: NotifyChannel[]) {
  const wa = channels.find((c) => c.type === "whatsapp") as
    | WhatsappChannel
    | undefined;

  const enabled = wa?.enabled ?? false;
  const phone = wa?.phone;

  const digits = phone ? normalizePhoneE164ish(phone) : null;
  const wa_me = digits ? `https://wa.me/${encodeURIComponent(digits)}` : null;

  return {
    enabled,
    phone: phone ?? undefined,
    wa_me,
    source: wa ? "db" : "none",
  } as const;
}

function buildTelegramOnboardingUrl(botUsername: string, restaurantId: string) {
  const u = botUsername.replace(/^@/, "").trim();
  if (!u) return null;
  const rid = (restaurantId ?? "").trim();
  if (!rid) return null;
  return `https://t.me/${encodeURIComponent(u)}?start=${encodeURIComponent(
    `wepax_${rid}`,
  )}`;
}

function tryExtractBotUsernameFromGetMe(json: Json): string | null {
  try {
    if (!json || typeof json !== "object" || Array.isArray(json)) return null;
    const obj = json as Record<string, Json>;
    const res = obj["result"];
    if (!res || typeof res !== "object" || Array.isArray(res)) return null;
    const rr = res as Record<string, Json>;
    const uname = rr["username"];
    if (typeof uname === "string" && uname.trim()) return uname.trim();
    return null;
  } catch {
    return null;
  }
}

function pickCardSeverity(c: CardsRow): CardSeverity {
  const s = (c.severity ?? null) as CardSeverity | null;
  if (s === "critical" || s === "warn" || s === "info") return s;
  // fallback legacy based on priority/priority_score
  const p = Number(c.priority_score ?? c.priority ?? 0);
  if (Number.isFinite(p)) {
    if (p >= 80) return "critical";
    if (p >= 50) return "warn";
  }
  return "info";
}

function severityRank(sev: CardSeverity): number {
  if (sev === "critical") return 3;
  if (sev === "warn") return 2;
  return 1;
}

function maxSeverity(cards: CardsRow[]): CardSeverity {
  let best: CardSeverity = "info";
  for (const c of cards) {
    const s = pickCardSeverity(c);
    if (severityRank(s) > severityRank(best)) best = s;
  }
  return best;
}

function pickCooldownSecondsBySeverity(
  sev: CardSeverity,
  tg: {
    cooldown_critical_sec: number;
    cooldown_warn_sec: number;
    cooldown_info_sec: number;
  },
): number {
  if (sev === "critical") return tg.cooldown_critical_sec;
  if (sev === "warn") return tg.cooldown_warn_sec;
  return tg.cooldown_info_sec;
}

function getCtaHrefFromCard(
  card: CardsRow,
  baseUrl: string | null,
): string | null {
  try {
    const cta = card.cta_json;
    if (!cta || typeof cta !== "object" || Array.isArray(cta)) return null;
    const o = cta as Record<string, unknown>;
    const href = o["href"];
    if (typeof href === "string" && href.trim()) {
      return absolutizeHref(baseUrl, href.trim());
    }
    return null;
  } catch {
    return null;
  }
}

function safeLower(s: string): string {
  return (s ?? "").toLowerCase();
}

async function getRestaurantNameBestEffort(
  admin: SupabaseClient,
  restaurantId: string,
): Promise<string | null> {
  try {
    const { data, error } = await admin
      .from("restaurants")
      .select("name")
      .eq("id", restaurantId)
      .maybeSingle();

    if (error || !data) return null;

    const n = (data as { name?: unknown }).name;
    if (typeof n === "string" && n.trim()) return n.trim();

    return null;
  } catch {
    return null;
  }
}

function buildDirectorActionHints(cards: CardsRow[]): string[] {
  // “Autonomo” = guidato dai contenuti reali delle card.
  // Niente promesse di dati che non abbiamo: proponiamo azioni verificabili subito.
  const top = cards[0];
  const title = safeLower((top?.title ?? "").trim());
  const summary = safeLower((top?.summary ?? "").trim());
  const cat = safeLower((top?.category ?? "").trim());
  const joined = `${title}\n${summary}\n${cat}`.trim();

  const hints: string[] = [];

  // Tavoli bloccati / ritardi servizio
  if (
    joined.includes("tavol") &&
    (joined.includes("blocc") ||
      joined.includes("fermo") ||
      joined.includes("90") ||
      joined.includes("attesa") ||
      joined.includes("ritard"))
  ) {
    hints.push(
      "Vai in sala: identifica i tavoli coinvolti e verifica se manca qualcosa (conti, piatti, caffè, dolci).",
    );
    hints.push(
      "Passa in cucina/pizzeria: chiedi lo stato comande e il motivo del blocco (forno, backlog, mancanza ingredienti).",
    );
    hints.push(
      "Se serve, riassegna un runner: 1 giro rapido di acqua/pane e aggiornamento tempi al tavolo.",
    );
    hints.push(
      "Chiedi al responsabile sala di turno: conferma tempi stimati e blocchi reali, poi sblocca priorità.",
    );
    return hints.slice(0, 4);
  }

  // No-show / prenotazioni a rischio
  if (
    joined.includes("no-show") ||
    joined.includes("noshow") ||
    joined.includes("non si presenta") ||
    joined.includes("risch") ||
    joined.includes("overbook")
  ) {
    hints.push(
      "Contatta subito il cliente (telefono/WhatsApp): conferma arrivo o libera il tavolo.",
    );
    hints.push(
      "Pre-allerta sala: prepara piano B (unisci tavoli o libera area) se conferma in ritardo.",
    );
    hints.push(
      "Se non risponde entro 10 minuti: marca come 'a rischio' e ribilancia disponibilità.",
    );
    return hints.slice(0, 3);
  }

  // HACCP / frigo / temperature
  if (
    joined.includes("haccp") ||
    joined.includes("frigo") ||
    joined.includes("temperat") ||
    joined.includes("congel")
  ) {
    hints.push(
      "Controllo immediato: misura temperatura e annota la lettura reale (non stimata).",
    );
    hints.push(
      "Se fuori soglia: sposta prodotto critico nel frigo di backup e segnala al responsabile.",
    );
    hints.push(
      "Verifica porte/guarnizioni e reset rapido (apertura prolungata, sbrinamento, carico eccessivo).",
    );
    return hints.slice(0, 3);
  }

  // Fallback: triage direttore
  hints.push(
    "Controllo rapido sul campo: verifica se il problema è reale adesso o già rientrato.",
  );
  hints.push(
    "Chiedi al responsabile di turno una causa precisa e un tempo di rientro (minuti).",
  );
  hints.push(
    "Se impatta clienti: comunica subito una stima chiara e una soluzione (offerta, cambio tempi, alternativa).",
  );
  return hints.slice(0, 3);
}

function buildCardsMessage(
  cards: CardsRow[],
  restaurantName: string | null,
  baseUrl: string | null,
): string {
  const lines: string[] = [];

  const sev = maxSeverity(cards);

  const brand = restaurantName ? `• ${restaurantName}` : "";
  const header =
    sev === "critical"
      ? `🚨 Direttore Operativo ${brand}`.trim()
      : `⚠️ Direttore Operativo ${brand}`.trim();

  lines.push(header);
  lines.push("");

  // Linguaggio da ristorante: niente UUID/tenant nel messaggio
  lines.push(`Rilevata situazione: ${cards.length} segnalazione/i attiva/e.`);
  lines.push("");

  // Sort: rank_score first (runtime model), then severity, then priority_score/priority, then created_at
  const sorted = [...cards].sort((a, b) => {
    const sa = pickCardSeverity(a);
    const sb = pickCardSeverity(b);

    const ia = extractImpactConfidenceFromCard(a as unknown);
    const ib = extractImpactConfidenceFromCard(b as unknown);

    const ra = computeRankScore({
      priorityScore: Number(a.priority_score ?? a.priority ?? 0),
      severity: sa,
      impact: ia.impact,
      confidence: ia.confidence,
    });

    const rb = computeRankScore({
      priorityScore: Number(b.priority_score ?? b.priority ?? 0),
      severity: sb,
      impact: ib.impact,
      confidence: ib.confidence,
    });

    if (rb !== ra) return rb - ra;

    const dr = severityRank(sb) - severityRank(sa);
    if (dr !== 0) return dr;

    const pa = Number(a.priority_score ?? a.priority ?? 0);
    const pb = Number(b.priority_score ?? b.priority ?? 0);
    if (Number.isFinite(pb) && Number.isFinite(pa) && pb !== pa) return pb - pa;

    return (b.created_at ?? "").localeCompare(a.created_at ?? "");
  });

  // Top details (keep telegram short)
  const top = sorted[0];
  if (top) {
    const s = pickCardSeverity(top);
    const icon = s === "critical" ? "🚨" : s === "warn" ? "⚠️" : "ℹ️";
    const title = (top.title ?? "").trim() || "Segnalazione";
    const summary = (top.summary ?? "").trim();

    lines.push(`${icon} ${title}`);
    if (summary) lines.push(`- ${summary}`);
    lines.push("");
  }

  // Dynamic action hints (Director thinking)
  const hints = buildDirectorActionHints(sorted);
  if (hints.length) {
    lines.push("Azioni operative (60 secondi):");
    for (const h of hints) lines.push(`- ${h}`);
    lines.push("");
  }

  // Optional: show up to 3 cards quick
  const maxCards = Math.min(3, sorted.length);
  if (maxCards > 1) {
    lines.push("Altre segnalazioni:");
    for (const c of sorted.slice(1, maxCards)) {
      const s = pickCardSeverity(c);
      const icon = s === "critical" ? "🚨" : s === "warn" ? "⚠️" : "ℹ️";
      const title = (c.title ?? "").trim() || "Segnalazione";
      lines.push(`- ${icon} ${title}`);
    }
    lines.push("");
  }

  // CTA absolute links (Telegram clickables)
  const directorUrl = absolutizeHref(baseUrl, "/admin/director");
  const cockpitUrl = absolutizeHref(baseUrl, "/admin/admin-dashboard");
  const docsUrl = absolutizeHref(baseUrl, "/admin/docs");

  lines.push("Azioni rapide:");
  lines.push("Apri Direttore");
  lines.push(directorUrl);
  lines.push("");
  lines.push("Apri Centro di Controllo");
  lines.push(cockpitUrl);
  lines.push("");
  lines.push("Apri Documenti Operativi");
  lines.push(docsUrl);

  // Include card CTA (absolute) if present, but keep short
  const href = top ? getCtaHrefFromCard(top, baseUrl) : null;
  if (href) {
    lines.push("");
    lines.push("Dettaglio segnalazione:");
    lines.push(href);
  }

  return lines.join("\n").trim();
}

function buildWhatsappPrefillText(
  cards: CardsRow[],
  restaurantName: string | null,
): string {
  const sev = maxSeverity(cards);
  const head = sev === "critical" ? "DIRETTORE: CRITICO" : "DIRETTORE: ATTENZIONE";
  const place = restaurantName ? `\n${restaurantName}\n` : "\n";

  const top = `${head}${place}`;

  const items = [...cards]
    .sort((a, b) => {
      const sa = pickCardSeverity(a);
      const sb = pickCardSeverity(b);

      const ia = extractImpactConfidenceFromCard(a as unknown);
      const ib = extractImpactConfidenceFromCard(b as unknown);

      const ra = computeRankScore({
        priorityScore: Number(a.priority_score ?? a.priority ?? 0),
        severity: sa,
        impact: ia.impact,
        confidence: ia.confidence,
      });

      const rb = computeRankScore({
        priorityScore: Number(b.priority_score ?? b.priority ?? 0),
        severity: sb,
        impact: ib.impact,
        confidence: ib.confidence,
      });

      if (rb !== ra) return rb - ra;
      return severityRank(sb) - severityRank(sa);
    })
    .slice(0, 6) // keep short: WhatsApp-friendly
    .map((c) => {
      const s = pickCardSeverity(c);
      const icon = s === "critical" ? "🚨" : "⚠️";
      const title = (c.title ?? "").trim() || "Segnalazione";
      const summary = (c.summary ?? "").trim();
      return summary ? `${icon} ${title}\n- ${summary}` : `${icon} ${title}`;
    });

  return (top + items.join("\n\n")).trim();
}

function buildTestMessage(params: {
  restaurantName: string | null;
  cardsFound: number;
  note?: string | null;
}): string {
  const lines: string[] = [];
  lines.push("✅ WePAX • Direttore Operativo");
  lines.push("Ping test notifiche");
  lines.push("");
  if (params.restaurantName) lines.push(`${params.restaurantName}`);
  lines.push(`Segnalazioni attive: ${params.cardsFound}`);
  lines.push(`Ora: ${new Date().toLocaleString("it-IT")}`);
  if (params.note) {
    const n = params.note.trim();
    if (n) {
      lines.push("");
      lines.push(`Note: ${n.slice(0, 280)}`);
    }
  }
  return lines.join("\n");
}

async function fetchJsonSafe(
  url: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; json: Json | null; text: string }> {
  try {
    const res = await fetch(url, init);
    const status = res.status;
    const text = await res.text().catch(() => "");
    let parsed: Json | null = null;
    try {
      parsed = text ? (JSON.parse(text) as Json) : null;
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status, json: parsed, text };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "network error";
    return { ok: false, status: 0, json: null, text: msg };
  }
}

async function telegramGetMe(botToken: string) {
  const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getMe`;
  return await fetchJsonSafe(url, { method: "GET" });
}

async function telegramGetChat(botToken: string, chatId: string) {
  const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getChat`;
  return await fetchJsonSafe(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId }),
  });
}

async function telegramSendMessage(
  botToken: string,
  chatId: string,
  text: string,
): Promise<{ ok: boolean; error?: string; provider?: Json }> {
  const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;
  const payload = {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  };

  const out = await fetchJsonSafe(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!out.ok) {
    const err = out.status
      ? `Telegram HTTP ${out.status} ${
          out.json ? JSON.stringify(out.json) : out.text
        }`.trim()
      : `Telegram network ${out.text}`.trim();
    return { ok: false, error: err, provider: out.json };
  }
  return { ok: true, provider: out.json };
}

function getQueryParam(url: string, key: string): string | null {
  try {
    const u = new URL(url);
    return u.searchParams.get(key);
  } catch {
    return null;
  }
}

function getIntParam(url: string, key: string, fallback: number): number {
  const v = getQueryParam(url, key);
  if (!v) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(1, Math.floor(n)) : fallback;
}

function getRequiredEnv(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

function createAdminClient(): SupabaseClient {
  const url = getRequiredEnv("SUPABASE_URL");
  const key = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-client-info": "ops-director-notifier" } },
  });
}

async function tryInsertNotification(params: {
  admin: SupabaseClient;
  restaurantId: string;
  channel: string;
  status: "attempted" | "sent" | "error" | "skipped";
  message: string | null;
  error: string | null;
  provider_response: Json | null;
  cardIds: string[];
  sentAt: string | null;
  dedupKey: string | null;
}): Promise<{ attempted: boolean; inserted: boolean; error?: string }> {
  const {
    admin,
    restaurantId,
    channel,
    status,
    message,
    error,
    provider_response,
    cardIds,
    sentAt,
    dedupKey,
  } = params;

  try {
    const { error: insErr } = await admin
      .from("ops_director_notifications")
      .upsert(
        {
          restaurant_id: restaurantId,
          channel,
          status,
          message,
          error,
          provider_response,
          card_ids: cardIds.length ? cardIds : null,
          cards_count: cardIds.length ? cardIds.length : null,
          sent_at: sentAt,
          dedup_key: dedupKey,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "restaurant_id,channel,dedup_key" },
      );

    if (insErr) {
      return { attempted: true, inserted: false, error: insErr.message };
    }
    return { attempted: true, inserted: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "insert error";
    return { attempted: true, inserted: false, error: msg };
  }
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0");
  return hex;
}

function stableDedupSeed(restaurantId: string, cards: CardsRow[]): string {
  // Stable across runs: sort by id, include severity + priority_score + created_at + dedup_key
  const ids = cards
    .map((c) => ({
      id: c.id,
      sev: pickCardSeverity(c),
      ps: Number(c.priority_score ?? c.priority ?? 0),
      dk: c.dedup_key ?? null,
      t: c.created_at,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  return JSON.stringify({
    restaurantId,
    cards: ids,
  });
}

async function wasRecentlyNotified(params: {
  admin: SupabaseClient;
  restaurantId: string;
  dedupKey: string;
  cooldownSec: number;
}): Promise<{
  skip: boolean;
  reason: string | null;
  lastSentAt: string | null;
}> {
  const { admin, restaurantId, dedupKey, cooldownSec } = params;
  if (cooldownSec <= 0) return { skip: false, reason: null, lastSentAt: null };

  const since = new Date(Date.now() - cooldownSec * 1000).toISOString();

  try {
    const { data, error } = await admin
      .from("ops_director_notifications")
      .select("sent_at,created_at,status")
      .eq("restaurant_id", restaurantId)
      .eq("dedup_key", dedupKey)
      .eq("status", "sent")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      return { skip: false, reason: null, lastSentAt: null };
    }

    const row =
      Array.isArray(data) && data.length
        ? (data[0] as { sent_at?: string | null; created_at?: string | null })
        : null;
    if (!row) return { skip: false, reason: null, lastSentAt: null };

    return {
      skip: true,
      reason: `Cooldown active (${cooldownSec}s) for same dedup batch`,
      lastSentAt: row.sent_at ?? row.created_at ?? null,
    };
  } catch {
    return { skip: false, reason: null, lastSentAt: null };
  }
}

function extractTelegramChatAndStartPayload(update: unknown): {
  chatId: string | null;
  startPayload: string | null;
  messageText: string | null;
} {
  try {
    if (!update || typeof update !== "object") {
      return { chatId: null, startPayload: null, messageText: null };
    }
    const u = update as Record<string, unknown>;

    const msg = (u["message"] ?? u["edited_message"] ?? null) as Record<
      string,
      unknown
    > | null;

    if (!msg || typeof msg !== "object") {
      return { chatId: null, startPayload: null, messageText: null };
    }

    const chat = (msg["chat"] ?? null) as Record<string, unknown> | null;
    const chatIdRaw = chat ? chat["id"] : null;

    const chatId =
      typeof chatIdRaw === "number"
        ? String(chatIdRaw)
        : typeof chatIdRaw === "string"
          ? chatIdRaw.trim()
          : null;

    const textRaw = msg["text"];
    const text =
      typeof textRaw === "string" && textRaw.trim() ? textRaw.trim() : null;

    // /start <payload>
    let payload: string | null = null;
    if (text) {
      const m = text.match(/^\/start(?:@[\w_]+)?(?:\s+(.+))?$/i);
      const p = m && m[1] ? m[1].trim() : "";
      payload = p ? p : null;
    }

    return { chatId: chatId || null, startPayload: payload, messageText: text };
  } catch {
    return { chatId: null, startPayload: null, messageText: null };
  }
}

function extractRestaurantIdFromStartPayload(
  payload: string | null,
): string | null {
  if (!payload) return null;
  const p = payload.trim();
  if (!p) return null;
  const m = p.match(/^wepax_(.+)$/i);
  const rid = m && m[1] ? m[1].trim() : "";
  return rid ? rid : null;
}

function buildNotifyChannelsObjectFromNormalized(
  channels: NotifyChannel[],
): Record<string, Json> {
  const out: Record<string, Json> = {};

  const tg = channels.find((c) => c.type === "telegram") as
    | TelegramChannel
    | undefined;
  if (tg) {
    out.telegram = {
      enabled: tg.enabled ?? true,
      bot_token: tg.bot_token ?? null,
      chat_id: tg.chat_id ?? null,
      cooldown_critical_sec: tg.cooldown_critical_sec ?? null,
      cooldown_warn_sec: tg.cooldown_warn_sec ?? null,
      cooldown_info_sec: tg.cooldown_info_sec ?? null,
    } as unknown as Json;
  }

  const wa = channels.find((c) => c.type === "whatsapp") as
    | WhatsappChannel
    | undefined;
  if (wa) {
    out.whatsapp = {
      enabled: wa.enabled ?? false,
      phone: wa.phone ?? null,
    } as unknown as Json;
  }

  return out;
}

async function upsertTelegramChatIdForTenant(params: {
  admin: SupabaseClient;
  restaurantId: string;
  chatId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { admin, restaurantId, chatId } = params;

  try {
    const { data: cfgRow, error: cfgErr } = await admin
      .from("restaurant_ai_config")
      .select("notify_channels")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (cfgErr) return { ok: false, error: cfgErr.message };

    const channels = normalizeNotifyChannels(
      cfgRow?.notify_channels as unknown,
    );

    let tg = channels.find((c) => c.type === "telegram") as
      | TelegramChannel
      | undefined;
    if (!tg) {
      tg = { type: "telegram", enabled: true };
      channels.unshift(tg);
    }

    tg.enabled = true;
    tg.chat_id = chatId;

    const nextObj = buildNotifyChannelsObjectFromNormalized(channels);

    if (cfgRow) {
      const { error: upErr } = await admin
        .from("restaurant_ai_config")
        .update({
          notify_channels: nextObj as unknown as Json,
        })
        .eq("restaurant_id", restaurantId);

      if (upErr) return { ok: false, error: upErr.message };
      return { ok: true };
    }

    const { error: insErr } = await admin.from("restaurant_ai_config").insert({
      restaurant_id: restaurantId,
      notify_channels: nextObj as unknown as Json,
    });

    if (insErr) return { ok: false, error: insErr.message };
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "update error";
    return { ok: false, error: msg };
  }
}

// ===========================
// Director runtime (DB-backed)
// ===========================

type RuntimeStatus =
  | "idle"
  | "sending"
  | "ok"
  | "error"
  | "disabled"
  | "cooldown";

type RuntimeSeverity = "info" | "warn" | "critical";

type DirectorRuntime = {
  status: RuntimeStatus;
  lastAttemptAt?: string | null;
  lastOkAt?: string | null;
  lastErrorAt?: string | null;
  lastErrorMsg?: string | null;
  cooldownUntil?: string | null;
  lastKind?: string | null;
  lastSeverity?: RuntimeSeverity | null;
  sentCount?: number | null;
  dedupKey?: string | null;
};

type DirectorStateRow = {
  state_json: Json;
  version: number | null;
};

function isoNow(): string {
  return new Date().toISOString();
}

function asObjectJson(v: Json): Record<string, Json> {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return v as Record<string, Json>;
  }
  return {};
}

function safeNum(v: unknown, fallback = 0) {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function addSecondsIso(baseIso: string, sec: number): string {
  const t = Date.parse(baseIso);
  const s = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
  const out = new Date((Number.isFinite(t) ? t : Date.now()) + s * 1000);
  return out.toISOString();
}

async function writeDirectorRuntime(
  admin: SupabaseClient,
  restaurant_id: string,
  patch: Partial<DirectorRuntime> & { status: RuntimeStatus },
) {
  try {
    const now = isoNow();

    const { data: stRowRaw, error: stErr } = await admin
      .from("ops_director_state")
      .select("state_json,version")
      .eq("restaurant_id", restaurant_id)
      .eq("scope", "global")
      .maybeSingle();

    let prevState: Record<string, Json> = {};
    let prevVersion = 0;

    if (!stErr && stRowRaw) {
      const stRow = stRowRaw as DirectorStateRow;
      prevState = asObjectJson(stRow.state_json);
      prevVersion = safeNum(stRow.version, 0);
    }

    const prevRuntime = asObjectJson(
      prevState["runtime"] as Json,
    ) as unknown as Partial<DirectorRuntime>;

    const nextSentCount =
      patch.sentCount !== undefined
        ? patch.sentCount
        : patch.status === "ok"
          ? safeNum(prevRuntime.sentCount, 0) + 1
          : (prevRuntime.sentCount ?? null);

    const nextRuntime: DirectorRuntime = {
      status: patch.status,
      lastAttemptAt: patch.lastAttemptAt ?? now,
      lastOkAt:
        patch.lastOkAt ??
        (patch.status === "ok" ? now : (prevRuntime.lastOkAt ?? null)),
      lastErrorAt:
        patch.lastErrorAt ??
        (patch.status === "error" ? now : (prevRuntime.lastErrorAt ?? null)),
      lastErrorMsg:
        patch.lastErrorMsg !== undefined
          ? patch.lastErrorMsg
          : patch.status === "ok"
            ? null
            : (prevRuntime.lastErrorMsg ?? null),
      cooldownUntil: patch.cooldownUntil ?? prevRuntime.cooldownUntil ?? null,
      lastKind: patch.lastKind ?? prevRuntime.lastKind ?? null,
      lastSeverity: patch.lastSeverity ?? prevRuntime.lastSeverity ?? null,
      sentCount: nextSentCount,
      dedupKey: patch.dedupKey ?? prevRuntime.dedupKey ?? null,
    };

    const nextState: Record<string, Json> = {
      ...prevState,
      runtime: nextRuntime as unknown as Json,
    };

    await admin.from("ops_director_state").upsert(
      {
        restaurant_id,
        scope: "global",
        version: prevVersion > 0 ? prevVersion + 1 : 1,
        last_event_at: now,
        state_json: nextState as unknown as Json,
        updated_at: now,
      },
      { onConflict: "restaurant_id,scope" },
    );
  } catch {
    // swallow
  }
}

Deno.serve(async (req: Request) => {
  // ---- Telegram webhook onboarding (auto-bind chat_id) ----
  try {
    const webhookSecret = (
      Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? ""
    ).trim();
    const gotSecret = (
      req.headers.get("x-telegram-bot-api-secret-token") ?? ""
    ).trim();

    if (webhookSecret && gotSecret && gotSecret === webhookSecret) {
      if (req.method !== "POST") {
        return jsonResponse(
          { ok: true, handled: "telegram_webhook", note: "ignored" },
          200,
        );
      }

      let payload: unknown = null;
      try {
        payload = await req.json();
      } catch {
        payload = null;
      }

      const { chatId, startPayload, messageText } =
        extractTelegramChatAndStartPayload(payload);

      const restaurantIdFromStart =
        extractRestaurantIdFromStartPayload(startPayload);

      const admin = createAdminClient();

      if (!chatId || !restaurantIdFromStart) {
        return jsonResponse(
          {
            ok: true,
            handled: "telegram_webhook",
            bound: false,
            reason: !chatId
              ? "missing chat id"
              : "missing/invalid start payload",
            seen_text: messageText ?? null,
            start_payload: startPayload ?? null,
          },
          200,
        );
      }

      const up = await upsertTelegramChatIdForTenant({
        admin,
        restaurantId: restaurantIdFromStart,
        chatId,
      });

      if (up.ok) {
        await writeDirectorRuntime(admin, restaurantIdFromStart, {
          status: "ok",
          lastKind: "telegram_onboard",
          lastSeverity: "info",
          lastErrorMsg: null,
        });
      } else {
        await writeDirectorRuntime(admin, restaurantIdFromStart, {
          status: "error",
          lastKind: "telegram_onboard",
          lastSeverity: "warn",
          lastErrorMsg: "TELEGRAM_BIND_FAILED",
        });
      }

      try {
        const cfgRes = await admin
          .from("restaurant_ai_config")
          .select("notify_channels")
          .eq("restaurant_id", restaurantIdFromStart)
          .maybeSingle();
        const channels = normalizeNotifyChannels(
          cfgRes.data?.notify_channels as unknown,
        );
        const tg = pickTelegramConfig(channels);
        if (tg.enabled && tg.bot_token) {
          await telegramSendMessage(
            tg.bot_token,
            chatId,
            up.ok
              ? "✅ WePAX collegato. Notifiche Direttore attive su questa chat."
              : `⚠️ WePAX: collegamento non riuscito. ${
                  up.error ? `(${safeStr(up.error, 180)}) ` : ""
                }Riprova /start oppure apri l'Admin.`,
          );
        }
      } catch {
        // ignore
      }

      return jsonResponse(
        {
          ok: true,
          handled: "telegram_webhook",
          bound: up.ok,
          restaurantId: restaurantIdFromStart,
          chat_id: chatId,
          error: up.ok ? null : (up.error ?? "bind failed"),
        },
        200,
      );
    }
  } catch {
    // ignore webhook path errors
  }

  // ---- Director notifier API (protected) ----
  const expected = Deno.env.get("DIRECTOR_NOTIFIER_SECRET") ?? "";
  const got = (req.headers.get("x-director-secret") ?? "").trim();
  if (!expected || got !== expected) {
    return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  }

  let restaurantId = "";

  try {
    restaurantId = (getQueryParam(req.url, "restaurantId") || "").trim();
    if (!restaurantId) {
      return jsonResponse(
        { ok: false, error: "Missing restaurantId query param" },
        400,
      );
    }

    const limit = getIntParam(req.url, "limit", 10);
    const debug = asBool(getQueryParam(req.url, "debug"), false);

    // force/test mode (manda ping anche senza cards e bypassa cooldown)
    const force =
      asBool(getQueryParam(req.url, "force"), false) ||
      asBool(getQueryParam(req.url, "test"), false);

    const baseUrl = pickBestBaseUrl(req);

    const admin = createAdminClient();

    // 0) Restaurant name (best-effort). Usato SOLO per messaggi “da ristorante”.
    const restaurantName = await getRestaurantNameBestEffort(admin, restaurantId);

    // 1) Config per-tenant
    const cfgRes = await admin
      .from("restaurant_ai_config")
      .select("notify_channels")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    const channels = applyGatewayTelegramOverrides(normalizeNotifyChannels(
      cfgRes.data?.notify_channels as unknown,
    ), req);

    // 2) Cards attive, ma NOTIFICA SOLO warn+critical
    const cardsRes = await admin
      .from("ops_director_cards")
      .select(
        "id,status,severity,priority,priority_score,category,related_date,dedup_key,title,summary,cta_json,created_at",
      )
      .eq("restaurant_id", restaurantId)
      .in("status", ["open", "ack"])
      .in("severity", ["warn", "critical"])
      .order("priority_score", { ascending: false })
      .order("priority", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (cardsRes.error) {
      await writeDirectorRuntime(admin, restaurantId, {
        status: "error",
        lastKind: "notifier",
        lastSeverity: "warn",
        lastErrorMsg: "LOAD_CARDS_FAILED",
      });

      return jsonResponse(
        {
          ok: false,
          error: "Failed loading cards",
          details: cardsRes.error.message,
        },
        500,
      );
    }

    const cards = (cardsRes.data ?? []) as CardsRow[];

    // 3) Se nessuna card warn/critical: ok senza invio (o ping se force)
    if (cards.length === 0) {
      const tg = pickTelegramConfig(channels);
      const wa = pickWhatsappConfig(channels);

      let onboardingUrl: string | null = null;
      if (tg.enabled && tg.bot_token && !tg.chat_id) {
        const envBot = Deno.env.get("TELEGRAM_BOT_USERNAME") ?? "";
        const envBotU = envBot.trim() ? envBot.trim() : null;

        let botU: string | null = envBotU;
        if (!botU) {
          const me = await telegramGetMe(tg.bot_token);
          botU = tryExtractBotUsernameFromGetMe(me.json);
        }

        if (botU)
          onboardingUrl = buildTelegramOnboardingUrl(botU, restaurantId);
      }

      const base = {
        ok: true,
        restaurantId,
        restaurantName,
        limit,
        cardsFound: 0,
        forced: force,
        sent: false,
        sent_at: null,
        error: null,
        telegram: {
          enabled: tg.enabled,
          source: tg.source,
          hasToken: !!tg.bot_token,
          hasChatId: !!tg.chat_id,
          chat_id: tg.chat_id ? tg.chat_id : null,
          token_masked: maskToken(tg.bot_token),
          onboarding_url: onboardingUrl,
          cooldowns: {
            critical_sec: tg.cooldown_critical_sec,
            warn_sec: tg.cooldown_warn_sec,
            info_sec: tg.cooldown_info_sec,
          },
        },
        whatsapp: {
          enabled: wa.enabled,
          phone: wa.phone ?? null,
          wa_me: wa.wa_me,
          source: wa.source,
        },
        dedup: { dedup_key: null, cooldown_sec: null, skipped: false },
        log: { attempted: false, inserted: false },
        debug: debug
          ? { note: "No warn/critical open/todo/pending cards.", baseUrl }
          : null,
      } as Record<string, Json>;

      await writeDirectorRuntime(admin, restaurantId, {
        status: "ok",
        lastKind: force ? "test" : "notifier",
        lastSeverity: "info",
        lastErrorMsg: null,
      });

      if (!force) return jsonResponse(base, 200);

      // force ping test
      if (!tg.enabled || !tg.bot_token || !tg.chat_id) {
        const log = await tryInsertNotification({
          admin,
          restaurantId,
          channel: "telegram",
          status: "skipped",
          message: null,
          error:
            "Telegram not configured for test (missing token/chat_id or disabled)",
          provider_response: null,
          cardIds: [],
          sentAt: null,
          dedupKey: null,
        });
        base.log = log as unknown as Json;
        base.sent = false;
        base.sent_at = null;
        base.error =
          "Telegram not configured for test (missing token/chat_id or disabled)";
        return jsonResponse(base, 200);
      }

      await writeDirectorRuntime(admin, restaurantId, {
        status: "sending",
        lastKind: "test",
        lastSeverity: "info",
        lastErrorMsg: null,
      });

      const pingText = safeStr(
        buildTestMessage({
          restaurantName,
          cardsFound: 0,
          note: "Ping test (nessuna segnalazione warn/critical attiva).",
        }),
        3500,
      );

      const sendRes = await telegramSendMessage(
        tg.bot_token,
        tg.chat_id,
        pingText,
      );

      const sentAt = sendRes.ok ? isoNow() : null;

      base.sent = sendRes.ok;
      base.sent_at = sentAt;
      base.error = sendRes.ok
        ? null
        : (sendRes.error ?? "Telegram send failed");

      if (sendRes.ok) {
        await writeDirectorRuntime(admin, restaurantId, {
          status: "ok",
          lastKind: "test",
          lastSeverity: "info",
          lastErrorMsg: null,
        });
      } else {
        await writeDirectorRuntime(admin, restaurantId, {
          status: "error",
          lastKind: "test",
          lastSeverity: "warn",
          lastErrorMsg: "TELEGRAM_SEND_FAILED",
        });
      }

      const log = await tryInsertNotification({
        admin,
        restaurantId,
        channel: "telegram",
        status: sendRes.ok ? "sent" : "error",
        message: pingText,
        error: sendRes.ok ? null : (sendRes.error ?? "Telegram send failed"),
        provider_response: sendRes.provider ?? null,
        cardIds: [],
        sentAt,
        dedupKey: null,
      });

      base.log = log as unknown as Json;

      if (debug) {
        const dbg: Record<string, Json> = {
          telegram_getMe: null,
          telegram_getChat: null,
          note: "Force/test enabled: ping sent even with zero cards (bypasses cooldown).",
          baseUrl,
        };
        const me = await telegramGetMe(tg.bot_token);
        dbg.telegram_getMe = me as unknown as Json;
        const ch = await telegramGetChat(tg.bot_token, tg.chat_id);
        dbg.telegram_getChat = ch as unknown as Json;
        base.debug = dbg as unknown as Json;
      }

      return jsonResponse(base, 200);
    }

    // 4) Channel configs
    const tg = pickTelegramConfig(channels);
    const wa = pickWhatsappConfig(channels);

    const hasToken = !!tg.bot_token;
    const hasChatId = !!tg.chat_id;

    const responseBase: Record<string, Json> = {
      ok: true,
      restaurantId,
      restaurantName,
      limit,
      cardsFound: cards.length,
      forced: force,
      telegram: {
        enabled: tg.enabled,
        source: tg.source,
        hasToken,
        hasChatId,
        chat_id: tg.chat_id ? tg.chat_id : null,
        token_masked: maskToken(tg.bot_token),
        onboarding_url: null,
        cooldowns: {
          critical_sec: tg.cooldown_critical_sec,
          warn_sec: tg.cooldown_warn_sec,
          info_sec: tg.cooldown_info_sec,
        },
      },
      whatsapp: {
        enabled: wa.enabled,
        phone: wa.phone ?? null,
        wa_me: wa.wa_me,
        source: wa.source,
        // enterprise note: server-side cannot "send" WhatsApp without provider; we generate a deep link for client/operator.
        ready: wa.enabled && !!wa.wa_me,
      },
      dedup: {
        dedup_key: null,
        cooldown_sec: null,
        skipped: false,
        last_sent_at: null,
        reason: null,
      },
      sent: false,
      sent_at: null,
      error: null,
      log: { attempted: false, inserted: false },
      log_whatsapp: { attempted: false, inserted: false },
      whatsapp_draft: null,
      whatsapp_link: null,
      debug: null,
    };

    if (!tg.enabled || !tg.bot_token || !tg.chat_id) {
      let errMsg =
        "Telegram not configured (missing token/chat_id or disabled)";
      let lastErr = "TELEGRAM_NOT_CONFIGURED";

      let onboardingUrl: string | null = null;

      if (!tg.enabled) {
        errMsg = "Telegram disabled for tenant";
        lastErr = "TELEGRAM_DISABLED";
      } else if (!tg.bot_token) {
        errMsg = "Telegram missing bot token";
        lastErr = "TELEGRAM_MISSING_TOKEN";
      } else if (!tg.chat_id) {
        errMsg = "Telegram chat_id missing: onboarding required";
        lastErr = "TELEGRAM_MISSING_CHAT_ID";

        const envBot = Deno.env.get("TELEGRAM_BOT_USERNAME") ?? "";
        const envBotU = envBot.trim() ? envBot.trim() : null;

        let botU: string | null = envBotU;
        if (!botU) {
          const me = await telegramGetMe(tg.bot_token);
          botU = tryExtractBotUsernameFromGetMe(me.json);
        }

        if (botU)
          onboardingUrl = buildTelegramOnboardingUrl(botU, restaurantId);

        (responseBase.telegram as Record<string, Json>)["onboarding_url"] =
          onboardingUrl;
      }

      await writeDirectorRuntime(admin, restaurantId, {
        status: "disabled",
        lastKind: force ? "test" : "notifier",
        lastSeverity: "warn",
        lastErrorMsg: lastErr,
      });

      const log = await tryInsertNotification({
        admin,
        restaurantId,
        channel: "telegram",
        status: "skipped",
        message: null,
        error: errMsg,
        provider_response: null,
        cardIds: cards.map((c) => c.id),
        sentAt: null,
        dedupKey: null,
      });

      responseBase.log = log as unknown as Json;
      responseBase.error = errMsg;
      return jsonResponse(responseBase, 200);
    }

    // 5) Dedup + cooldown by severity (warn/critical only)
    const topSeverity = maxSeverity(cards);
    const cooldownSec = pickCooldownSecondsBySeverity(topSeverity, tg);

    const seed = stableDedupSeed(restaurantId, cards);
    const dedupKey = await sha256Hex(seed);

    responseBase.dedup = {
      dedup_key: dedupKey,
      cooldown_sec: cooldownSec,
      skipped: false,
      last_sent_at: null,
      reason: null,
    } as unknown as Json;

    if (!force) {
      const recent = await wasRecentlyNotified({
        admin,
        restaurantId,
        dedupKey,
        cooldownSec,
      });

      if (recent.skip) {
        const now = isoNow();
        const cooldownUntil =
          cooldownSec > 0 ? addSecondsIso(now, cooldownSec) : null;

        await writeDirectorRuntime(admin, restaurantId, {
          status: "cooldown",
          lastKind: "notifier",
          lastSeverity: topSeverity,
          cooldownUntil,
          dedupKey,
          lastErrorMsg: null,
        });

        responseBase.dedup = {
          dedup_key: dedupKey,
          cooldown_sec: cooldownSec,
          skipped: true,
          last_sent_at: recent.lastSentAt,
          reason: recent.reason,
        } as unknown as Json;

        const log = await tryInsertNotification({
          admin,
          restaurantId,
          channel: "telegram",
          status: "skipped",
          message: null,
          error: recent.reason ?? "Cooldown active",
          provider_response: null,
          cardIds: cards.map((c) => c.id),
          sentAt: null,
          dedupKey,
        });

        responseBase.log = log as unknown as Json;
        responseBase.sent = false;
        responseBase.sent_at = null;
        responseBase.error = null;

        // Also prepare WhatsApp draft/link (operator-ready) even when cooldown skips telegram
        if (wa.enabled && wa.wa_me) {
          const waText = buildWhatsappPrefillText(cards, restaurantName);
          responseBase.whatsapp_draft = waText as unknown as Json;
          responseBase.whatsapp_link =
            `${wa.wa_me}?text=${encodeURIComponent(waText)}` as unknown as Json;

          const wlog = await tryInsertNotification({
            admin,
            restaurantId,
            channel: "whatsapp",
            status: "skipped",
            message: waText,
            error:
              "WhatsApp provider not configured: generated wa.me link only (operator action required)",
            provider_response: {
              wa_me: wa.wa_me,
              link: `${wa.wa_me}?text=${encodeURIComponent(waText)}`,
            } as unknown as Json,
            cardIds: cards.map((c) => c.id),
            sentAt: null,
            dedupKey,
          });
          responseBase.log_whatsapp = wlog as unknown as Json;
        }

        if (debug) {
          const dbg: Record<string, Json> = {
            telegram_getMe: null,
            telegram_getChat: null,
            note: "Skipped by cooldown. To bypass cooldown, call with &force=1.",
            baseUrl,
          };
          const me = await telegramGetMe(tg.bot_token);
          dbg.telegram_getMe = me as unknown as Json;
          const ch = await telegramGetChat(tg.bot_token, tg.chat_id);
          dbg.telegram_getChat = ch as unknown as Json;
          responseBase.debug = dbg as unknown as Json;
        }

        return jsonResponse(responseBase, 200);
      }
    } else if (debug) {
      responseBase.debug = {
        note: "Force/test enabled: bypass cooldown/dedup checks.",
        baseUrl,
      } as unknown as Json;
    }

    // 6) Build message + send Telegram (with absolute links + action hints + restaurant name)
    const text = safeStr(buildCardsMessage(cards, restaurantName, baseUrl), 3500);

    await writeDirectorRuntime(admin, restaurantId, {
      status: "sending",
      lastKind: force ? "force_send" : "notifier",
      lastSeverity: topSeverity,
      dedupKey,
      lastErrorMsg: null,
    });

    let dbg: Record<string, Json> | null = null;
    if (debug) {
      dbg = {
        telegram_getMe: null,
        telegram_getChat: null,
        note: "If getChat fails with 'chat not found', the chat_id is wrong for this bot OR the bot is not in that chat (or missing -100... for supergroups).",
        baseUrl,
      };

      const me = await telegramGetMe(tg.bot_token);
      dbg.telegram_getMe = me as unknown as Json;

      const ch = await telegramGetChat(tg.bot_token, tg.chat_id);
      dbg.telegram_getChat = ch as unknown as Json;
    }

    const sendRes = await telegramSendMessage(tg.bot_token, tg.chat_id, text);

    const sentAt = sendRes.ok ? new Date().toISOString() : null;
    responseBase.sent = sendRes.ok;
    responseBase.sent_at = sentAt;
    responseBase.error = sendRes.ok
      ? null
      : (sendRes.error ?? "Telegram send failed");
    responseBase.debug = (dbg ?? responseBase.debug) as unknown as Json;

    if (sendRes.ok) {
      await writeDirectorRuntime(admin, restaurantId, {
        status: "ok",
        lastKind: force ? "force_send" : "notifier",
        lastSeverity: topSeverity,
        dedupKey,
        lastErrorMsg: null,
      });
    } else {
      await writeDirectorRuntime(admin, restaurantId, {
        status: "error",
        lastKind: force ? "force_send" : "notifier",
        lastSeverity: "warn",
        dedupKey,
        lastErrorMsg: "TELEGRAM_SEND_FAILED",
      });
    }

    const log = await tryInsertNotification({
      admin,
      restaurantId,
      channel: "telegram",
      status: sendRes.ok ? "sent" : "error",
      message: text,
      error: sendRes.ok ? null : (sendRes.error ?? "Telegram send failed"),
      provider_response: sendRes.provider ?? null,
      cardIds: cards.map((c) => c.id),
      sentAt,
      dedupKey,
    });

    responseBase.log = log as unknown as Json;

    // 7) WhatsApp: no provider => generate operator-ready link (same dedupKey)
    if (wa.enabled && wa.wa_me) {
      const waText = buildWhatsappPrefillText(cards, restaurantName);
      const waLink = `${wa.wa_me}?text=${encodeURIComponent(waText)}`;

      responseBase.whatsapp_draft = waText as unknown as Json;
      responseBase.whatsapp_link = waLink as unknown as Json;

      const wlog = await tryInsertNotification({
        admin,
        restaurantId,
        channel: "whatsapp",
        status: "skipped",
        message: waText,
        error:
          "WhatsApp provider not configured: generated wa.me link only (operator action required)",
        provider_response: { wa_me: wa.wa_me, link: waLink } as unknown as Json,
        cardIds: cards.map((c) => c.id),
        sentAt: null,
        dedupKey,
      });

      responseBase.log_whatsapp = wlog as unknown as Json;
    }

    return jsonResponse(responseBase, 200);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";

    try {
      if (restaurantId) {
        const admin = createAdminClient();
        await writeDirectorRuntime(admin, restaurantId, {
          status: "error",
          lastKind: "notifier",
          lastSeverity: "warn",
          lastErrorMsg: "NOTIFIER_FAILED",
        });
      }
    } catch {
      // ignore
    }

    return jsonResponse({ ok: false, error: msg }, 500);
  }
});
