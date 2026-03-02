// app/api/notify/director/route.ts
// Notifica il direttore via WhatsApp/Telegram per eventi critici del Cockpit (SaaS tenant-aware)
// Compatibile con:
//  A) nuovo payload: { restaurantId, kind, severity, title, message, channels, meta? }
//  B) legacy payload: { restaurantId, type, payload, channels }
//
// NOTE (prod):
// - WhatsApp "manuale" (wa.me) è solo apertura chat: qui parliamo di invio server-side.
// - Twilio WhatsApp richiede numero abilitato + template/24h rules a seconda del setup.

import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

type DirectorSeverity = "info" | "warn" | "danger" | "critical";
type DirectorKind = "LATE" | "NOSHOW" | "QUEUE_CRITICAL" | "TEST" | "DIRECTOR_CARD";

type LegacyType =
  | "COCKPIT_RED_ALERT"
  | "NO_SHOW_BULK"
  | "QUEUE_CRITICAL"
  | "OCCUPANCY_PEAK";

type NotifyChannels = {
  telegram?: boolean;
  whatsapp?: boolean;
  // cockpit può arrivare dal client: lo ignoriamo lato route
  cockpit?: boolean;
};

type NewPayload = {
  restaurantId: string;
  kind: DirectorKind;
  severity: DirectorSeverity;
  title: string;
  message: string;
  channels?: NotifyChannels;
  meta?: Record<string, any>;
};

type LegacyPayload = {
  restaurantId: string;
  type: LegacyType;
  payload: Record<string, any>;
  channels?: NotifyChannels;
};

type AnyPayload = Partial<NewPayload & LegacyPayload> & {
  restaurantId?: string;
};

type DirectorContactRow = {
  id: string;
  restaurant_id: string;
  role: string | null;
  phone: string | null;
  telegram_chat_id: string | null;
  email: string | null;
  created_at: string | null;
};

type RestaurantNotifyConfig = {
  // normalized
  notifyChannels?: NotifyChannels;
  whatsappProvider?: "twilio" | "webhook" | "disabled";
  whatsappFrom?: string | null; // E.164 or already prefixed
  telegramChatId?: string | null;
  directorPhone?: string | null;

  // optional per-restaurant Twilio (se un domani vuoi subaccounts/bring-your-own-twilio)
  twilioAccountSid?: string | null;
  twilioAuthToken?: string | null;
};

function escapeHtml(s: string) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function sevEmoji(sev: DirectorSeverity) {
  switch (sev) {
    case "critical":
      return "🚨";
    case "danger":
      return "🔥";
    case "warn":
      return "⚠️";
    default:
      return "ℹ️";
  }
}

function roleWeight(roleRaw: string | null) {
  const r = String(roleRaw || "").toLowerCase();
  if (r === "owner") return 0;
  if (r === "director") return 1;
  if (r === "manager") return 2;
  if (r === "admin") return 3;
  return 10;
}

function clampInt(n: any, min: number, max: number) {
  const x = Number(n);
  if (!Number.isFinite(x)) return min;
  return Math.max(min, Math.min(max, Math.trunc(x)));
}

function parseIsoMs(iso: any): number {
  const t = Date.parse(String(iso || ""));
  return Number.isFinite(t) ? t : 0;
}

// ---------------------
// ADMIN CLIENT (ROBUSTO)
// ---------------------
function getEnvAny(keys: string[]) {
  for (const k of keys) {
    const v = (process.env as any)?.[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function getAdminClient(): SupabaseClient | null {
  const sb = supabaseAdmin();
  if (sb) return sb as unknown as SupabaseClient;

  // Fallback: crea un vero service-role client anche se supabaseAdmin() è nullo
  const url = getEnvAny(["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"]);
  const serviceKey = getEnvAny(["SUPABASE_SERVICE_ROLE_KEY"]);
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "notify-director-route" } },
  });
}

// ---------------------
// PHONE NORMALIZATION
// ---------------------
function normalizeE164(input: any): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;

  // strip "whatsapp:" prefix if present
  let s = raw.replace(/^whatsapp:/i, "").trim();

  // keep digits and plus, drop spaces/()/- etc
  s = s.replace(/[^\d+]/g, "");

  if (!s) return null;

  // 00 prefix -> +
  if (s.startsWith("00")) s = "+" + s.slice(2);

  // if it's all digits, add + (best-effort)
  if (!s.startsWith("+") && /^\d{10,15}$/.test(s)) s = "+" + s;

  // final sanity: + then 10-15 digits
  if (!/^\+\d{10,15}$/.test(s)) return null;

  return s;
}

function toTwilioWhatsAppAddress(e164: string) {
  const n = normalizeE164(e164);
  if (!n) return null;
  return `whatsapp:${n}`;
}

function normalizeTwilioFrom(fromRaw: any) {
  // accepts "+1415..." OR "whatsapp:+1415..."
  const e164 = normalizeE164(fromRaw);
  if (!e164) return null;
  return `whatsapp:${e164}`;
}

// ---------------------
// RESTAURANT CONFIG (optional)
// ---------------------
async function fetchRestaurantNotifyConfig(
  sb: SupabaseClient | null,
  restaurantId: string,
): Promise<RestaurantNotifyConfig> {
  if (!sb) return {};

  try {
    // preferisco select("*") per evitare rotture schema (colonne mancanti)
    const q = await sb
      .from("restaurant_ai_config")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (q.error || !q.data) return {};

    const row: any = q.data;

    // channels can be in different shapes
    const ch = (row.notify_channels ||
      row.notifyChannels ||
      row.channels ||
      row.notify ||
      null) as any;
    const notifyChannels: NotifyChannels | undefined = ch
      ? {
          telegram: !!(ch.telegram ?? ch.tg ?? ch.Telegram),
          whatsapp: !!(ch.whatsapp ?? ch.wa ?? ch.WhatsApp),
        }
      : undefined;

    const whatsappProvider = (row.whatsapp_provider ||
      row.whatsappProvider ||
      row.wa_provider ||
      row.waProvider ||
      null) as "twilio" | "webhook" | "disabled" | null;

    const whatsappFrom =
      row.whatsapp_from ||
      row.whatsappFrom ||
      row.twilio_whatsapp_from ||
      row.twilioWhatsAppFrom ||
      row.wa_from ||
      row.waFrom ||
      null;

    const telegramChatId =
      row.telegram_chat_id ||
      row.telegramChatId ||
      row.director_telegram_chat_id ||
      row.directorTelegramChatId ||
      null;

    const directorPhone =
      row.director_phone ||
      row.directorPhone ||
      row.whatsapp_phone ||
      row.whatsappPhone ||
      null;

    const twilioAccountSid =
      row.twilio_account_sid || row.twilioAccountSid || null;
    const twilioAuthToken =
      row.twilio_auth_token || row.twilioAuthToken || null;

    return {
      notifyChannels,
      whatsappProvider: whatsappProvider || undefined,
      whatsappFrom: whatsappFrom ? String(whatsappFrom) : null,
      telegramChatId: telegramChatId ? String(telegramChatId) : null,
      directorPhone: directorPhone ? String(directorPhone) : null,
      twilioAccountSid: twilioAccountSid ? String(twilioAccountSid) : null,
      twilioAuthToken: twilioAuthToken ? String(twilioAuthToken) : null,
    };
  } catch (_e) {
    // table missing / permissions etc.
    return {};
  }
}

async function fetchDirectorRows(
  sb: SupabaseClient | null,
  restaurantId: string,
): Promise<{
  rows: DirectorContactRow[];
  hadColumnFallback: boolean;
}> {
  if (!sb) return { rows: [], hadColumnFallback: false };

  const baseSelect =
    "id, restaurant_id, role, phone, telegram_chat_id, email, created_at";
  const fallbackSelect =
    "id, restaurant_id, role, telegram_chat_id, email, created_at";

  // prendo tutti i “ruoli responsabili”
  const roles = ["owner", "director", "manager", "admin"];

  // 1) tentativo completo (con phone)
  const q1 = await sb
    .from("restaurant_members")
    .select(baseSelect)
    .eq("restaurant_id", restaurantId)
    .in("role", roles);

  if (!q1.error) {
    return {
      rows: (q1.data || []) as DirectorContactRow[],
      hadColumnFallback: false,
    };
  }

  // 2) fallback se per qualche motivo phone non esiste (schema vecchio)
  const msg = String(q1.error.message || "").toLowerCase();
  if (msg.includes("phone") && msg.includes("does not exist")) {
    const q2 = await sb
      .from("restaurant_members")
      .select(fallbackSelect)
      .eq("restaurant_id", restaurantId)
      .in("role", roles);

    if (!q2.error) {
      const rows = (q2.data || []) as any[];
      // normalizzo phone a null
      const normalized = rows.map((r) => ({
        ...r,
        phone: null,
      })) as DirectorContactRow[];
      return { rows: normalized, hadColumnFallback: true };
    }
  }

  // altro errore
  console.warn("fetchDirectorRows error:", q1.error.message);
  return { rows: [], hadColumnFallback: false };
}

function pickTargets(rows: DirectorContactRow[]) {
  const sorted = [...rows].sort((a, b) => {
    const dw = roleWeight(a.role) - roleWeight(b.role);
    if (dw !== 0) return dw;
    const at = Date.parse(a.created_at || "") || 0;
    const bt = Date.parse(b.created_at || "") || 0;
    return at - bt;
  });

  const bestTelegram = sorted.find((r) => (r.telegram_chat_id || "").trim());
  const bestWhatsApp = sorted.find((r) => (r.phone || "").trim());
  const bestAny = sorted[0];

  return { bestTelegram, bestWhatsApp, bestAny, sorted };
}

// ---------- legacy generator (type/payload) ----------
function generateLegacyMessage(
  type: LegacyType,
  payload: Record<string, any>,
): { whatsapp: string; telegram: string } {
  const baseTime = new Date().toLocaleTimeString("it-IT");

  switch (type) {
    case "COCKPIT_RED_ALERT": {
      const { noShowArrivalsCount = 0, serviceQueueCritical = 0 } = payload;
      return {
        whatsapp: `🚨 ALLERTA CENTRO CONTROLLO ${baseTime}\n\n❌ NO-SHOW: ${noShowArrivalsCount}\n⏱️ Queue CRIT: ${serviceQueueCritical}\n\nVerifica l'app immediato.`,
        telegram: `🚨 <b>ALLERTA CENTRO CONTROLLO</b> ${baseTime}\n\n❌ NO-SHOW: <code>${noShowArrivalsCount}</code>\n⏱️ Queue CRIT: <code>${serviceQueueCritical}</code>\n\nVerifica l'app immediato.`,
      };
    }
    case "NO_SHOW_BULK": {
      const { count = 0, names = [] } = payload;
      const nameStr = Array.isArray(names) ? names.slice(0, 3).join(", ") : "";
      return {
        whatsapp: `⏰ NO-SHOW: ${count} prenotazioni oltre grace period\n${nameStr ? `Es: ${nameStr}` : ""}\n\nChiama subito.`,
        telegram: `⏰ <b>NO-SHOW BULK</b>\n${count} prenotazioni\n${nameStr ? `<code>${escapeHtml(nameStr)}</code>` : ""}\n\nAzione immediata.`,
      };
    }
    case "QUEUE_CRITICAL": {
      const { minutes = 0, count = 0 } = payload;
      return {
        whatsapp: `🚨 SERVICE QUEUE CRITICA\n${count} richieste in attesa >>${minutes}min\n\nAssegna runner ora.`,
        telegram: `🚨 <b>SERVICE QUEUE CRITICA</b>\n<code>${count}</code> richieste > <code>${minutes}min</code>\n\nAssegna runner ORA.`,
      };
    }
    case "OCCUPANCY_PEAK": {
      const { percent = 0, pax = 0 } = payload;
      return {
        whatsapp: `🔥 OCCUPANCY PEAK\n${percent}% occupazione (${pax} persone)\n\nRinforza staff, managed waiting list.`,
        telegram: `🔥 <b>OCCUPANCY PEAK</b>\n<code>${percent}%</code> occupazione\n<code>${pax}</code> persone in sala\n\nRinforza staff.`,
      };
    }
    default:
      return { whatsapp: "Avviso dal locale", telegram: "Avviso dal locale" };
  }
}

// ---------- WhatsApp provider (Twilio / Webhook) ----------
async function sendWhatsAppMessage(
  phoneRaw: string,
  message: string,
  restaurantId: string,
  cfg?: RestaurantNotifyConfig,
): Promise<{
  ok: boolean;
  error?: string;
  messageId?: string;
  provider?: string;
}> {
  try {
    const phoneE164 = normalizeE164(phoneRaw);
    if (!phoneE164)
      return {
        ok: false,
        error: "Numero WhatsApp non valido (serve E.164, es: +39333...)",
      };

    const toAddr = toTwilioWhatsAppAddress(phoneE164);
    if (!toAddr) return { ok: false, error: "Numero WhatsApp non valido" };

    const accountSid = (
      cfg?.twilioAccountSid ||
      process.env.TWILIO_ACCOUNT_SID ||
      ""
    ).trim();
    const authToken = (
      cfg?.twilioAuthToken ||
      process.env.TWILIO_AUTH_TOKEN ||
      ""
    ).trim();
    const fromRaw = cfg?.whatsappFrom || process.env.TWILIO_WHATSAPP_FROM || "";
    const fromAddr = normalizeTwilioFrom(fromRaw);

    const prefer = (cfg?.whatsappProvider || "").toLowerCase();
    const forceWebhook = prefer === "webhook";
    const forceDisabled = prefer === "disabled";

    if (forceDisabled) {
      return {
        ok: false,
        error: "WhatsApp disabilitato per questo ristorante",
        provider: "disabled",
      };
    }

    // 1) Twilio (default if creds present)
    if (!forceWebhook && accountSid && authToken && fromAddr) {
      const twilioAuth = Buffer.from(`${accountSid}:${authToken}`).toString(
        "base64",
      );

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${twilioAuth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            From: fromAddr,
            To: toAddr,
            Body: message,
          }).toString(),
        },
      );

      // Twilio returns JSON even on errors; keep as text fallback
      const bodyTxt = await res.text().catch(() => "");
      if (res.ok) {
        try {
          const json = JSON.parse(bodyTxt || "{}");
          return { ok: true, messageId: json.sid, provider: "twilio" };
        } catch {
          return { ok: true, provider: "twilio" };
        }
      }

      // attempt to parse Twilio error
      try {
        const j = JSON.parse(bodyTxt || "{}");
        const msg = j?.message ? String(j.message) : bodyTxt;
        const code = j?.code ? ` code=${j.code}` : "";
        return {
          ok: false,
          error: `Twilio ${res.status}${code}: ${msg}`.slice(0, 900),
          provider: "twilio",
        };
      } catch {
        return {
          ok: false,
          error: `Twilio ${res.status}: ${bodyTxt}`.slice(0, 900),
          provider: "twilio",
        };
      }
    }

    // 2) Webhook (optional)
    const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
    if (webhookUrl) {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phoneE164,
          message,
          restaurantId,
          timestamp: new Date().toISOString(),
          source: "cockpit_alert",
        }),
      });

      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        return { ok: true, messageId: json?.messageId, provider: "webhook" };
      }
      const txt = await res.text().catch(() => "");
      return {
        ok: false,
        error: `Webhook ${res.status}: ${txt}`.slice(0, 900),
        provider: "webhook",
      };
    }

    // no provider available
    if (!accountSid || !authToken || !fromAddr) {
      const missing = [
        !accountSid ? "TWILIO_ACCOUNT_SID" : null,
        !authToken ? "TWILIO_AUTH_TOKEN" : null,
        !fromAddr ? "TWILIO_WHATSAPP_FROM" : null,
      ].filter(Boolean);
      return {
        ok: false,
        error: `Twilio non configurato (${missing.join(", ")})`,
        provider: "twilio",
      };
    }

    return {
      ok: false,
      error: "WhatsApp provider non configurato",
      provider: "none",
    };
  } catch (err: any) {
    return {
      ok: false,
      error: String(err?.message || err),
      provider: "unknown",
    };
  }
}

// ---------- Telegram provider ----------
async function sendTelegramMessage(
  chatId: string,
  message: string,
): Promise<{
  ok: boolean;
  error?: string;
  messageId?: string;
  provider?: string;
}> {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken)
      return {
        ok: false,
        error: "TELEGRAM_BOT_TOKEN non configurato",
        provider: "telegram",
      };

    const res = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      },
    );

    const txt = await res.text().catch(() => "");
    if (res.ok) {
      try {
        const json = JSON.parse(txt || "{}");
        return {
          ok: true,
          messageId: String(json?.result?.message_id),
          provider: "telegram",
        };
      } catch {
        return { ok: true, provider: "telegram" };
      }
    }
    return {
      ok: false,
      error: `Telegram ${res.status}: ${txt}`.slice(0, 900),
      provider: "telegram",
    };
  } catch (err: any) {
    return {
      ok: false,
      error: String(err?.message || err),
      provider: "telegram",
    };
  }
}

// ---------- optional outbox (best-effort) ----------
async function insertOutboxRow(sb: SupabaseClient | null, row: Record<string, any>) {
  try {
    if (!sb) return;
    // tabella opzionale: se non esiste, ignoriamo
    const ins = await sb.from("notify_outbox").insert(row);
    if (ins.error) {
      // ignore
    }
  } catch {
    // ignore
  }
}

// ---------- DEDUPE/COOLDOWN (director_notifications_log) ----------
function buildDirectorCardAlertType(sev: string, dedupKey: string) {
  const s = String(sev || "info").toLowerCase();
  const k = String(dedupKey || "").trim();
  return `DIRECTOR_CARD:${s}:${k || "no-dedup"}`;
}

async function shouldSkipByCooldown(params: {
  sb: SupabaseClient | null;
  restaurantId: string;
  alertType: string;
  cooldownSeconds: number;
}): Promise<{ skip: boolean; lastTimestamp?: string | null; reason?: string; error?: string | null }> {
  const { sb, restaurantId, alertType, cooldownSeconds } = params;

  const cd = clampInt(cooldownSeconds, 0, 7 * 24 * 3600);
  if (cd <= 0) return { skip: false };

  if (!sb) {
    return { skip: false, reason: "no_admin_client", error: "NO_ADMIN_CLIENT" };
  }

  try {
    const q = await sb
      .from("director_notifications_log")
      .select("timestamp")
      .eq("restaurant_id", restaurantId)
      .eq("alert_type", alertType)
      .order("timestamp", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (q.error) {
      return { skip: false, reason: "cooldown_check_failed", error: String(q.error.message || q.error) };
    }
    if (!q.data) return { skip: false };

    const lastIso = (q.data as any)?.timestamp ? String((q.data as any).timestamp) : null;
    const lastMs = parseIsoMs(lastIso);
    const nowMs = Date.now();

    if (lastMs > 0 && nowMs - lastMs < cd * 1000) {
      return { skip: true, lastTimestamp: lastIso, reason: `cooldown_${cd}s` };
    }

    return { skip: false, lastTimestamp: lastIso };
  } catch (e: any) {
    return { skip: false, reason: "cooldown_check_failed", error: String(e?.message || e) };
  }
}

export async function POST(req: NextRequest) {
  try {
    const sb = getAdminClient();

    const body = (await req.json()) as AnyPayload;
    const restaurantId = String(body.restaurantId || "").trim();
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "restaurantId obbligatorio" },
        { status: 400 },
      );
    }

    // Load config (optional, does not fail the route)
    const cfg = await fetchRestaurantNotifyConfig(sb, restaurantId);

    // channels: request overrides config; if none provided, fallback to config; else default all false.
    const incoming: NotifyChannels | undefined = body.channels
      ? (body.channels as any)
      : undefined;
    const reqTelegram = !!incoming?.telegram;
    const reqWhatsApp = !!incoming?.whatsapp;

    const cfgTelegram = !!cfg.notifyChannels?.telegram;
    const cfgWhatsApp = !!cfg.notifyChannels?.whatsapp;

    const wantTelegram = reqTelegram || (!incoming && cfgTelegram);
    const wantWhatsApp = reqWhatsApp || (!incoming && cfgWhatsApp);

    if (!wantTelegram && !wantWhatsApp) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Nessun canale attivo (telegram/whatsapp) nel payload o config ristorante",
        },
        { status: 400 },
      );
    }

    // --- contatti (tenant-aware) ---
    const { rows, hadColumnFallback } = await fetchDirectorRows(sb, restaurantId);
    const { bestTelegram, bestWhatsApp, sorted } = pickTargets(rows);

    // overrides from config (optional)
    const overridePhone = normalizeE164(cfg.directorPhone);
    const overrideChat = (cfg.telegramChatId || "").trim() || null;

    // --- costruzione messaggi ---
    let alertTypeForLog = "CUSTOM";
    let waText = "";
    let tgText = "";

    // cooldown / dedupe
    let cooldownSeconds = 0;
    let dedupeKeyForCooldown = "";
    let lastNotifyAt: string | null = null;
    let cooldownCheckError: string | null = null;

    if (
      body.kind &&
      body.severity &&
      body.title != null &&
      body.message != null
    ) {
      // NUOVO payload
      const kind = String(body.kind) as DirectorKind;
      const sev = String(body.severity) as DirectorSeverity;
      const title = String(body.title || "").trim() || "Avviso";
      const msg = String(body.message || "").trim();
      const stamp = new Date().toLocaleTimeString("it-IT");

      if (kind === "DIRECTOR_CARD") {
        const meta = (body.meta || {}) as Record<string, any>;
        dedupeKeyForCooldown = String(meta.dedup_key || meta.dedupKey || "").trim();
        cooldownSeconds = clampInt(meta.cooldown_seconds ?? meta.cooldownSeconds ?? 600, 0, 7 * 24 * 3600);

        alertTypeForLog = buildDirectorCardAlertType(sev, dedupeKeyForCooldown);

        const cd = await shouldSkipByCooldown({
          sb,
          restaurantId,
          alertType: alertTypeForLog,
          cooldownSeconds,
        });

        if (cd.lastTimestamp) lastNotifyAt = cd.lastTimestamp;
        if (cd.error) cooldownCheckError = cd.error;

        // Se hit cooldown, SKIP e ritorna OK
        if (cd.skip) {
          // log dello skip (best-effort)
          let logError: string | null = null;
          try {
            if (sb) {
              const ins = await sb.from("director_notifications_log").insert({
                restaurant_id: restaurantId,
                alert_type: alertTypeForLog,
                channels_used: { telegram: wantTelegram, whatsapp: wantWhatsApp },
                results: [],
                timestamp: new Date().toISOString(),
                meta: {
                  skipped: true,
                  skip_reason: cd.reason || null,
                  last_notify_at: lastNotifyAt,
                  cooldown_seconds: cooldownSeconds,
                  dedup_key: dedupeKeyForCooldown || null,
                  hadColumnFallback,
                  cooldown_check_error: cooldownCheckError,
                  raw: body.meta || null,
                },
              });
              if (ins.error) logError = String(ins.error.message || ins.error);
            } else {
              logError = "NO_ADMIN_CLIENT";
            }
          } catch (e: any) {
            logError = String(e?.message || e);
          }

          return NextResponse.json(
            {
              ok: true,
              skipped: true,
              reason: cd.reason || "cooldown",
              last_notify_at: lastNotifyAt,
              cooldown_seconds: cooldownSeconds,
              alert_type: alertTypeForLog,
              log_error: logError,
              cooldown_check_error: cooldownCheckError,
            },
            { status: 200 },
          );
        }

        const cardId = String(meta.card_id || meta.cardId || "").trim();
        const manualUrl = String(meta.manual_url || meta.manualUrl || "").trim();
        const directorUrl = cardId
          ? `/admin/director?card=${encodeURIComponent(cardId)}`
          : `/admin/director`;

        const extraLines = [
          manualUrl ? `📘 Manuale: ${manualUrl}` : null,
          `🗂️ Schede Direttore: ${directorUrl}`,
          dedupeKeyForCooldown ? `🔁 Dedupe: ${dedupeKeyForCooldown}` : null,
        ].filter(Boolean);

        waText =
          `${sevEmoji(sev)} ${title}\n\n${msg}` +
          (extraLines.length ? `\n\n${extraLines.join("\n")}` : "") +
          `\n\n⏱️ ${stamp}`;

        tgText =
          `${sevEmoji(sev)} <b>${escapeHtml(title)}</b>\n\n${escapeHtml(msg)}` +
          (extraLines.length
            ? `\n\n${extraLines.map((l) => escapeHtml(String(l))).join("\n")}`
            : "") +
          `\n\n<i>${escapeHtml(stamp)}</i>`;
      } else {
        alertTypeForLog = `KIND_${kind}`;
        waText = `${sevEmoji(sev)} ${title}\n\n${msg}\n\n⏱️ ${stamp}`;
        tgText = `${sevEmoji(sev)} <b>${escapeHtml(title)}</b>\n\n${escapeHtml(
          msg,
        )}\n\n<i>${escapeHtml(stamp)}</i>`;
      }
    } else if (body.type && body.payload) {
      // LEGACY payload
      const type = body.type as LegacyType;
      const payload = (body.payload || {}) as Record<string, any>;
      alertTypeForLog = type;

      const out = generateLegacyMessage(type, payload);
      waText = out.whatsapp;
      tgText = out.telegram;
    } else {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Payload non valido (mancano kind/severity/title/message o type/payload)",
        },
        { status: 400 },
      );
    }

    const results: any[] = [];

    // WhatsApp
    if (wantWhatsApp) {
      const phone = overridePhone || normalizeE164(bestWhatsApp?.phone) || null;
      if (phone) {
        const waRes = await sendWhatsAppMessage(
          phone,
          waText,
          restaurantId,
          cfg,
        );
        results.push({
          channel: "whatsapp",
          provider: waRes.provider,
          target: {
            memberId: bestWhatsApp?.id || null,
            role: bestWhatsApp?.role || null,
            phone,
            source: overridePhone ? "config" : "restaurant_members",
          },
          ok: waRes.ok,
          error: waRes.error,
          messageId: waRes.messageId,
        });

        await insertOutboxRow(sb, {
          restaurant_id: restaurantId,
          channel: "whatsapp",
          to: phone,
          provider: waRes.provider || null,
          status: waRes.ok ? "sent" : "error",
          provider_message_id: waRes.messageId || null,
          error: waRes.ok ? null : waRes.error || null,
          created_at: new Date().toISOString(),
          kind: alertTypeForLog,
        });
      } else {
        results.push({
          channel: "whatsapp",
          ok: false,
          error:
            "Nessun contatto phone per WhatsApp (configura Team > phone o restaurant_ai_config.director_phone).",
        });
      }
    }

    // Telegram
    if (wantTelegram) {
      const chatId =
        overrideChat || (bestTelegram?.telegram_chat_id || "").trim() || null;
      if (chatId) {
        const tgRes = await sendTelegramMessage(chatId, tgText);
        results.push({
          channel: "telegram",
          provider: tgRes.provider,
          target: {
            memberId: bestTelegram?.id || null,
            role: bestTelegram?.role || null,
            telegram_chat_id: chatId,
            source: overrideChat ? "config" : "restaurant_members",
          },
          ok: tgRes.ok,
          error: tgRes.error,
          messageId: tgRes.messageId,
        });

        await insertOutboxRow(sb, {
          restaurant_id: restaurantId,
          channel: "telegram",
          to: chatId,
          provider: "telegram",
          status: tgRes.ok ? "sent" : "error",
          provider_message_id: tgRes.messageId || null,
          error: tgRes.ok ? null : tgRes.error || null,
          created_at: new Date().toISOString(),
          kind: alertTypeForLog,
        });
      } else {
        results.push({
          channel: "telegram",
          ok: false,
          error:
            "Nessun contatto telegram_chat_id (configura Team > telegram_chat_id o restaurant_ai_config.telegram_chat_id).",
        });
      }
    }

    // Log (non critico) ma NON silenzioso: se fallisce lo rimandiamo al caller
    let logError: string | null = null;
    try {
      if (sb) {
        const ins = await sb.from("director_notifications_log").insert({
          restaurant_id: restaurantId,
          alert_type: alertTypeForLog,
          channels_used: { telegram: wantTelegram, whatsapp: wantWhatsApp },
          results,
          timestamp: new Date().toISOString(),
          meta: {
            hadColumnFallback,
            cooldown: {
              enabled: alertTypeForLog.startsWith("DIRECTOR_CARD:"),
              cooldown_seconds: cooldownSeconds || null,
              dedup_key: dedupeKeyForCooldown || null,
              last_notify_at: lastNotifyAt,
              cooldown_check_error: cooldownCheckError,
            },
            candidates: sorted.slice(0, 5).map((r) => ({
              id: r.id,
              role: r.role,
              hasPhone: !!(r.phone || "").trim(),
              hasTelegram: !!(r.telegram_chat_id || "").trim(),
              email: r.email,
            })),
            config: {
              notifyChannels: cfg.notifyChannels || null,
              whatsappProvider: cfg.whatsappProvider || null,
              whatsappFrom: cfg.whatsappFrom ? String(cfg.whatsappFrom) : null,
              telegramChatId: cfg.telegramChatId || null,
              directorPhone: cfg.directorPhone || null,
              hasTwilioSid: !!(cfg.twilioAccountSid || "").trim(),
              hasTwilioAuth: !!(cfg.twilioAuthToken || "").trim(),
            },
            raw: body.meta || null,
          },
        });
        if (ins.error) logError = String(ins.error.message || ins.error);
      } else {
        logError = "NO_ADMIN_CLIENT";
      }
    } catch (e: any) {
      logError = String(e?.message || e);
    }

    return NextResponse.json(
      {
        ok: true,
        results,
        log_error: logError,
        warning:
          results.length === 0
            ? "Nessun invio effettuato (mancano contatti/canali/provider)."
            : null,
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("notify/director error:", err);
    return NextResponse.json(
      { ok: false, error: String(err?.message || err) },
      { status: 500 },
    );
  }
}