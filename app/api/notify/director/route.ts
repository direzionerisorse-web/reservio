// app/api/notify/director/route.ts
// Notifica il direttore via WhatsApp/Telegram per eventi critici del Cockpit (SaaS tenant-aware)
// Compatibile con:
//  A) nuovo payload: { restaurantId, kind, severity, title, message, channels, meta? }
//  B) legacy payload: { restaurantId, type, payload, channels }

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

type DirectorSeverity = "info" | "warn" | "danger" | "critical";
type DirectorKind = "LATE" | "NOSHOW" | "QUEUE_CRITICAL" | "TEST";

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

type AnyPayload = Partial<NewPayload & LegacyPayload> & { restaurantId?: string };

type DirectorContactRow = {
  id: string;
  restaurant_id: string;
  role: string | null;
  phone: string | null;
  telegram_chat_id: string | null;
  email: string | null;
  created_at: string | null;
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

async function fetchDirectorRows(restaurantId: string): Promise<{
  rows: DirectorContactRow[];
  hadColumnFallback: boolean;
}> {
  const sb = supabaseAdmin();
  if (!sb) return { rows: [], hadColumnFallback: false };

  const baseSelect = "id, restaurant_id, role, phone, telegram_chat_id, email, created_at";
  const fallbackSelect = "id, restaurant_id, role, telegram_chat_id, email, created_at";

  // prendo tutti i “ruoli responsabili”
  const roles = ["owner", "director", "manager", "admin"];

  // 1) tentativo completo (con phone)
  const q1 = await sb
    .from("restaurant_members")
    .select(baseSelect)
    .eq("restaurant_id", restaurantId)
    .in("role", roles);

  if (!q1.error) {
    return { rows: (q1.data || []) as DirectorContactRow[], hadColumnFallback: false };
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
      const normalized = rows.map((r) => ({ ...r, phone: null })) as DirectorContactRow[];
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
  payload: Record<string, any>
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

// ---------- WhatsApp provider ----------
async function sendWhatsAppMessage(
  phone: string,
  message: string,
  restaurantId: string
): Promise<{ ok: boolean; error?: string; messageId?: string }> {
  try {
    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    if (twilioSid) {
      const twilioAuth = Buffer.from(
        `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
      ).toString("base64");

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${twilioAuth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            From: `whatsapp:${process.env.TWILIO_WHATSAPP_FROM || ""}`,
            To: `whatsapp:${phone}`,
            Body: message,
          }).toString(),
        }
      );

      if (res.ok) {
        const json = await res.json();
        return { ok: true, messageId: json.sid };
      }
      const txt = await res.text().catch(() => "");
      return { ok: false, error: `Twilio error ${res.status} ${txt}` };
    }

    const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
    if (webhookUrl) {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          message,
          restaurantId,
          timestamp: new Date().toISOString(),
          source: "cockpit_alert",
        }),
      });

      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        return { ok: true, messageId: json?.messageId };
      }
      const txt = await res.text().catch(() => "");
      return { ok: false, error: `Webhook error ${res.status} ${txt}` };
    }

    return { ok: false, error: "WhatsApp provider non configurato" };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

// ---------- Telegram provider ----------
async function sendTelegramMessage(
  chatId: string,
  message: string
): Promise<{ ok: boolean; error?: string; messageId?: string }> {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) return { ok: false, error: "TELEGRAM_BOT_TOKEN non configurato" };

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      return { ok: true, messageId: String(json?.result?.message_id) };
    }
    const txt = await res.text().catch(() => "");
    return { ok: false, error: `Telegram API error ${res.status} ${txt}` };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AnyPayload;
    const restaurantId = String(body.restaurantId || "").trim();
    if (!restaurantId) {
      return NextResponse.json({ ok: false, error: "restaurantId obbligatorio" }, { status: 400 });
    }

    const channels: NotifyChannels = (body.channels || {}) as any;
    const wantTelegram = !!channels.telegram;
    const wantWhatsApp = !!channels.whatsapp;

    if (!wantTelegram && !wantWhatsApp) {
      return NextResponse.json(
        { ok: false, error: "Nessun canale attivo (telegram/whatsapp)" },
        { status: 400 }
      );
    }

    // --- contatti (tenant-aware) ---
    const { rows, hadColumnFallback } = await fetchDirectorRows(restaurantId);
    const { bestTelegram, bestWhatsApp, sorted } = pickTargets(rows);

    // --- costruzione messaggi ---
    let alertTypeForLog = "CUSTOM";
    let waText = "";
    let tgText = "";

    if (body.kind && body.severity && body.title != null && body.message != null) {
      // NUOVO payload
      const kind = String(body.kind) as DirectorKind;
      const sev = String(body.severity) as DirectorSeverity;
      const title = String(body.title || "").trim() || "Avviso";
      const msg = String(body.message || "").trim();
      const stamp = new Date().toLocaleTimeString("it-IT");

      alertTypeForLog = `KIND_${kind}`;

      waText = `${sevEmoji(sev)} ${title}\n\n${msg}\n\n⏱️ ${stamp}`;
      tgText = `${sevEmoji(sev)} <b>${escapeHtml(title)}</b>\n\n${escapeHtml(msg)}\n\n<i>${escapeHtml(stamp)}</i>`;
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
        { ok: false, error: "Payload non valido (mancano kind/severity/title/message o type/payload)" },
        { status: 400 }
      );
    }

    const results: any[] = [];

    // WhatsApp
    if (wantWhatsApp) {
      if (bestWhatsApp?.phone) {
        const waRes = await sendWhatsAppMessage(bestWhatsApp.phone, waText, restaurantId);
        results.push({
          channel: "whatsapp",
          target: { memberId: bestWhatsApp.id, role: bestWhatsApp.role, phone: bestWhatsApp.phone },
          ...waRes,
        });
      } else {
        results.push({
          channel: "whatsapp",
          ok: false,
          error: "Nessun contatto con phone per WhatsApp (configura Team > phone).",
        });
      }
    }

    // Telegram
    if (wantTelegram) {
      if (bestTelegram?.telegram_chat_id) {
        const tgRes = await sendTelegramMessage(bestTelegram.telegram_chat_id, tgText);
        results.push({
          channel: "telegram",
          target: {
            memberId: bestTelegram.id,
            role: bestTelegram.role,
            telegram_chat_id: bestTelegram.telegram_chat_id,
          },
          ...tgRes,
        });
      } else {
        results.push({
          channel: "telegram",
          ok: false,
          error: "Nessun contatto con telegram_chat_id (configura Team > telegram_chat_id).",
        });
      }
    }

    // Log (non critico)
    try {
      const sb = supabaseAdmin();
      if (sb) {
        await sb.from("director_notifications_log").insert({
          restaurant_id: restaurantId,
          alert_type: alertTypeForLog,
          channels_used: { telegram: wantTelegram, whatsapp: wantWhatsApp },
          results,
          timestamp: new Date().toISOString(),
          meta: {
            hadColumnFallback,
            candidates: sorted.slice(0, 5).map((r) => ({
              id: r.id,
              role: r.role,
              hasPhone: !!(r.phone || "").trim(),
              hasTelegram: !!(r.telegram_chat_id || "").trim(),
              email: r.email,
            })),
            raw: body.meta || null,
          },
        });
      }
    } catch (e) {
      console.warn("director log insert failed (non-critical):", e);
    }

    return NextResponse.json(
      {
        ok: true,
        results,
        warning:
          results.length === 0
            ? "Nessun invio effettuato (mancano contatti/canali/provider)."
            : null,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("notify/director error:", err);
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
