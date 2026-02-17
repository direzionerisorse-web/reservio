import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
);

/**
 * Cerca il bot per token e ritorna restaurant_id
 */
export async function getBotAndRestaurant(botToken: string) {
  try {
    const { data, error } = await supabase
      .from("telegram_bots")
      .select("id, restaurant_id, bot_username, is_active")
      .eq("bot_token", botToken)
      .single();

    if (error || !data) {
      console.error("[Telegram] Bot not found:", botToken);
      return null;
    }

    if (!data.is_active) {
      console.warn("[Telegram] Bot is inactive:", botToken);
      return null;
    }

    return data;
  } catch (error) {
    console.error("[Telegram] Error fetching bot:", error);
    return null;
  }
}

/**
 * Estrai il token dalla URL: /api/telegram/webhook/TOKEN
 */
export function extractTokenFromUrl(pathname: string): string | null {
  const parts = pathname.split("/");
  const tokenIndex = parts.lastIndexOf("webhook") + 1;
  return tokenIndex > 0 && parts[tokenIndex] ? parts[tokenIndex] : null;
}

/**
 * Valida il token del bot (verifica che sia un formato valido)
 */
export function isValidBotToken(token: string): boolean {
  // Formato: numero:stringa
  // Es: 8289462716:AAFOXtZKua6enT6EFcwI4Zozsew0Yv58quY
  return /^\d+:[A-Za-z0-9_-]{30,}$/.test(token);
}
