// app/api/telegram/webhook/[token]/route.ts

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ==================== TYPES ====================

type TelegramUpdate = {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
};

type TelegramMessage = {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  photo?: TelegramPhoto[];
  document?: TelegramDocument;
  contact?: TelegramContact;
  location?: TelegramLocation;
  reply_to_message?: TelegramMessage;
  entities?: TelegramEntity[];
};

type TelegramCallbackQuery = {
  id: string;
  from: TelegramUser;
  chat_instance: string;
  message?: TelegramMessage;
  data?: string;
};

type TelegramUser = {
  id: number;
  is_bot: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
};

type TelegramChat = {
  id: number;
  type: string;
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
};

type TelegramPhoto = {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
};

type TelegramDocument = {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
};

type TelegramContact = {
  phone_number: string;
  first_name: string;
  last_name?: string;
  user_id?: number;
  vcard?: string;
};

type TelegramLocation = {
  longitude: number;
  latitude: number;
  horizontal_accuracy?: number;
};

type TelegramEntity = {
  type: string;
  offset: number;
  length: number;
};

type WebhookLog = {
  id?: string;
  token: string;
  update_id: number;
  user_id: number | null;
  user_name: string | null;
  chat_id: number;
  chat_type: string;
  message_type: string;
  text_preview: string | null;
  file_ids: string | null;
  contact_phone: string | null;
  location_data: any;
  raw_data: any;
  processed: boolean;
  error_message: string | null;
  created_at?: string;
};

// ==================== UTILITIES ====================

function safeStr(v: any): string {
  return String(v || "").trim();
}

function getMessageType(msg: TelegramMessage): string {
  if (msg.text) return "text";
  if (msg.photo?.length) return "photo";
  if (msg.document) return "document";
  if (msg.contact) return "contact";
  if (msg.location) return "location";
  return "unknown";
}

function extractTextPreview(
  msg: TelegramMessage,
  maxLen: number = 200,
): string | null {
  if (!msg.text) return null;
  const preview = msg.text.substring(0, maxLen);
  return preview.length < msg.text.length ? preview + "..." : preview;
}

function extractFileIds(msg: TelegramMessage): string[] {
  const ids: string[] = [];
  if (msg.photo?.length) {
    ids.push(...msg.photo.map((p) => p.file_id));
  }
  if (msg.document) {
    ids.push(msg.document.file_id);
  }
  return ids;
}

function getUserName(user: TelegramUser | undefined): string | null {
  if (!user) return null;
  const parts = [user.first_name, user.last_name].filter(Boolean);
  return parts.join(" ") || user.username || `User${user.id}`;
}

async function logWebhookToDb(sb: any, log: WebhookLog): Promise<void> {
  try {
    const { error } = await sb.from("telegram_webhook_logs").insert([
      {
        token: log.token,
        update_id: log.update_id,
        user_id: log.user_id,
        user_name: log.user_name,
        chat_id: log.chat_id,
        chat_type: log.chat_type,
        message_type: log.message_type,
        text_preview: log.text_preview,
        file_ids: log.file_ids ? JSON.stringify(log.file_ids) : null,
        contact_phone: log.contact_phone,
        location_data: log.location_data
          ? JSON.stringify(log.location_data)
          : null,
        raw_data: log.raw_data ? JSON.stringify(log.raw_data) : null,
        processed: log.processed,
        error_message: log.error_message,
      },
    ]);

    if (error) {
      console.warn("[Telegram Webhook] DB Log Error:", error?.message);
    }
  } catch (e) {
    console.warn("[Telegram Webhook] DB Log Exception:", e);
  }
}

async function notifyRestaurantAdmin(
  sb: any,
  telegramUserId: string | number,
  notification: {
    title: string;
    body: string;
    metadata?: Record<string, any>;
  },
): Promise<void> {
  try {
    const { error } = await sb.from("admin_notifications").insert([
      {
        telegram_user_id: String(telegramUserId),
        title: notification.title,
        body: notification.body,
        metadata: notification.metadata || {},
        read: false,
      },
    ]);

    if (error) {
      console.warn("[Telegram Webhook] Notification Error:", error?.message);
    }
  } catch (e) {
    console.warn("[Telegram Webhook] Notification Exception:", e);
  }
}

// ==================== MAIN HANDLER ====================

export async function POST(req: Request, context: any) {
  const startTime = Date.now();

  try {
    const { token } = await context.params;

    // ==================== VALIDATE TOKEN ====================

    const expectedToken = process.env.TELEGRAM_BOT_TOKEN || "";
    if (!expectedToken) {
      console.error("[Telegram Webhook] Missing TELEGRAM_BOT_TOKEN");
      return NextResponse.json(
        { ok: false, error: "Server misconfigured" },
        { status: 500 },
      );
    }

    if (safeStr(token) !== safeStr(expectedToken)) {
      console.warn("[Telegram Webhook] Invalid token attempt", {
        token: token?.substring(0, 10) + "...",
      });
      return NextResponse.json(
        { ok: false, error: "Invalid token" },
        { status: 403 },
      );
    }

    const sb = supabaseAdmin();
    if (!sb) {
      throw new Error("Missing SUPABASE env");
    }

    // ==================== PARSE BODY ====================

    const body = (await req.json().catch(() => ({}) as any)) as TelegramUpdate;

    if (!body.update_id) {
      console.warn("[Telegram Webhook] Missing update_id");
      return NextResponse.json(
        { ok: true, message: "Ignored (no update_id)" },
        { status: 200 },
      );
    }

    const updateId = body.update_id;
    const message = body.message;
    const callbackQuery = body.callback_query;

    console.log("[Telegram Webhook] Received", {
      update_id: updateId,
      has_message: !!message,
      has_callback: !!callbackQuery,
      duration_ms: Date.now() - startTime,
    });

    // ==================== PROCESS MESSAGE ====================

    if (message) {
      const msgType = getMessageType(message);
      const textPreview = extractTextPreview(message);
      const fileIds = extractFileIds(message);
      const userName = getUserName(message.from);
      const userId = message.from?.id || null;
      const chatId = message.chat.id;
      const chatType = message.chat.type;

      const log: WebhookLog = {
        token: expectedToken.substring(0, 20),
        update_id: updateId,
        user_id: userId,
        user_name: userName,
        chat_id: chatId,
        chat_type: chatType,
        message_type: msgType,
        text_preview: textPreview,
        file_ids: fileIds.length > 0 ? fileIds.join(",") : null,
        contact_phone: message.contact?.phone_number || null,
        location_data: message.location
          ? {
              latitude: message.location.latitude,
              longitude: message.location.longitude,
              accuracy: message.location.horizontal_accuracy,
            }
          : null,
        raw_data: message,
        processed: true,
        error_message: null,
      };

      // Log to database
      await logWebhookToDb(sb, log);

      // ==================== HANDLE COMMANDS ====================

      if (message.text) {
        const text = message.text.toLowerCase().trim();

        // /start command
        if (text === "/start") {
          console.log("[Telegram Webhook] /start from", { userId, userName });

          await notifyRestaurantAdmin(sb, userId || chatId, {
            title: "🔗 Telegram Connected",
            body: `User ${userName} started the bot.`,
            metadata: { update_id: updateId, user_id: userId },
          });
        }

        // /help command
        if (text === "/help") {
          console.log("[Telegram Webhook] /help from", { userId, userName });
        }

        // /checkin command (for reservations)
        if (text.startsWith("/checkin ")) {
          const code = text.replace("/checkin ", "").trim();
          console.log("[Telegram Webhook] /checkin attempt", {
            userId,
            userName,
            code,
          });

          if (!code) {
            console.warn("[Telegram Webhook] /checkin without code");
            return NextResponse.json(
              { ok: true, message: "checkin_processed" },
              { status: 200 },
            );
          }

          // Try to find reservation by QR code
          try {
            const { data: reservation, error: resErr } = await sb
              .from("reservations")
              .select("id, name, phone, date, time, pax, status, restaurant_id")
              .eq("qr_code", code)
              .maybeSingle();

            if (resErr) {
              console.error("[Telegram Webhook] Query error:", resErr);
              await logWebhookToDb(sb, {
                token: expectedToken.substring(0, 20),
                update_id: updateId,
                user_id: userId,
                user_name: userName,
                chat_id: chatId,
                chat_type: chatType,
                message_type: "text",
                text_preview: `/checkin ${code}`,
                file_ids: null,
                contact_phone: null,
                location_data: null,
                raw_data: { error: resErr?.message },
                processed: false,
                error_message: `Query error: ${resErr?.message}`,
              });
              return NextResponse.json(
                { ok: true, message: "checkin_error" },
                { status: 200 },
              );
            }

            if (!reservation) {
              console.warn("[Telegram Webhook] /checkin code not found", {
                code,
              });
              return NextResponse.json(
                { ok: true, message: "code_not_found" },
                { status: 200 },
              );
            }

            // Update reservation status to checked_in
            const { error: updateErr } = await sb
              .from("reservations")
              .update({
                status: "checked_in",
                checked_in_at: new Date().toISOString(),
                checked_in_by_telegram_user_id: String(userId),
              })
              .eq("id", (reservation as any).id);

            if (updateErr) {
              console.error("[Telegram Webhook] Update error:", updateErr);
              return NextResponse.json(
                { ok: true, message: "checkin_update_error" },
                { status: 200 },
              );
            }

            console.log("[Telegram Webhook] ✅ Checkin successful", {
              reservation_id: (reservation as any).id,
              user_id: userId,
            });

            // Notify admins
            try {
              const { data: restaurant } = await sb
                .from("restaurants")
                .select("id, telegram_user_id")
                .eq("id", (reservation as any).restaurant_id)
                .maybeSingle();

              if (restaurant && (restaurant as any).telegram_user_id) {
                await notifyRestaurantAdmin(
                  sb,
                  (restaurant as any).telegram_user_id,
                  {
                    title: "✅ Check-in Confirmed",
                    body: `${(reservation as any).name} (${(reservation as any).pax} pax) checked in via QR code.`,
                    metadata: {
                      reservation_id: (reservation as any).id,
                      telegram_user_id: userId,
                    },
                  },
                );
              }
            } catch (notifyErr) {
              console.warn(
                "[Telegram Webhook] Notification failed:",
                notifyErr,
              );
            }
          } catch (e) {
            console.error("[Telegram Webhook] /checkin exception:", e);
          }
        }

        // Generic text message
        console.log("[Telegram Webhook] Text message", {
          userId,
          userName,
          preview: textPreview,
        });
      }

      // ==================== HANDLE CONTACT SHARE ====================

      if (message.contact) {
        console.log("[Telegram Webhook] Contact received", {
          userId,
          userName,
          phone: message.contact.phone_number,
        });

        await notifyRestaurantAdmin(sb, userId || chatId, {
          title: "📞 Contact Received",
          body: `${message.contact.first_name} ${message.contact.last_name || ""} shared: ${message.contact.phone_number}`,
          metadata: {
            phone: message.contact.phone_number,
            user_id: userId,
          },
        });
      }

      // ==================== HANDLE LOCATION SHARE ====================

      if (message.location) {
        console.log("[Telegram Webhook] Location received", {
          userId,
          userName,
          lat: message.location.latitude,
          lng: message.location.longitude,
        });

        await notifyRestaurantAdmin(sb, userId || chatId, {
          title: "📍 Location Shared",
          body: `${userName} shared location: ${message.location.latitude.toFixed(4)}, ${message.location.longitude.toFixed(4)}`,
          metadata: {
            latitude: message.location.latitude,
            longitude: message.location.longitude,
            user_id: userId,
          },
        });
      }

      // ==================== HANDLE PHOTO ====================

      if (message.photo?.length) {
        console.log("[Telegram Webhook] Photo received", {
          userId,
          userName,
          count: message.photo.length,
        });

        await notifyRestaurantAdmin(sb, userId || chatId, {
          title: "📸 Photo Received",
          body: `${userName} sent ${message.photo.length} photo(s).`,
          metadata: {
            file_ids: fileIds,
            user_id: userId,
          },
        });
      }

      // ==================== HANDLE DOCUMENT ====================

      if (message.document) {
        console.log("[Telegram Webhook] Document received", {
          userId,
          userName,
          fileName: message.document.file_name,
          mimeType: message.document.mime_type,
        });

        await notifyRestaurantAdmin(sb, userId || chatId, {
          title: "📄 Document Received",
          body: `${userName} sent: ${message.document.file_name || "Unknown"}`,
          metadata: {
            file_id: message.document.file_id,
            file_name: message.document.file_name,
            mime_type: message.document.mime_type,
            user_id: userId,
          },
        });
      }
    }

    // ==================== PROCESS CALLBACK QUERY ====================

    if (callbackQuery) {
      console.log("[Telegram Webhook] Callback query", {
        from: callbackQuery.from?.first_name,
        data: callbackQuery.data,
      });

      // Answer callback query to remove loading state
      try {
        const botToken = expectedToken;
        await fetch(
          `https://api.telegram.org/bot${botToken}/answerCallbackQuery`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text: "Processing...",
              show_alert: false,
            }),
          },
        );
      } catch (e) {
        console.warn("[Telegram Webhook] Could not answer callback:", e);
      }
    }

    return NextResponse.json(
      {
        ok: true,
        update_id: updateId,
        processed: true,
        duration_ms: Date.now() - startTime,
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("[Telegram Webhook] ERROR", {
      error: err?.message,
      duration_ms: Date.now() - startTime,
      stack: err?.stack,
    });

    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  const u = new URL(req.url);

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    null;

  const userAgent = req.headers.get("user-agent") || null;

  return NextResponse.json(
    {
      ok: true,
      message: "Telegram webhook endpoint",
      method: "GET",
      path: u.pathname,
      query: Object.fromEntries(u.searchParams.entries()),
      ip,
      userAgent,
      ts: new Date().toISOString(),
    },
    { status: 200 },
  );
}
