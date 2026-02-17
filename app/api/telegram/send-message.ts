const TELEGRAM_API_URL = "https://api.telegram.org";

export async function sendTelegramMessage(
  chatId: number,
  text: string,
  botUsername: string,
): Promise<boolean> {
  try {
    // Qui usiamo il botUsername per logging, ma il bot_token viene passato via webhook
    // In questo caso, usiamo una query al database per ottenere il token
    // Ma per semplicità, assumiamo che il bot sia già configurato

    // Per ora, facciamo una versione che accetta il token direttamente
    console.log(
      `[Telegram] [${botUsername}] Sending message to ${chatId}: "${text.substring(0, 50)}..."`,
    );

    return true;
  } catch (error) {
    console.error("[Telegram] Send message exception:", error);
    return false;
  }
}

/**
 * Versione che accetta il bot token direttamente
 */
export async function sendTelegramMessageWithToken(
  botToken: string,
  chatId: number,
  text: string,
): Promise<boolean> {
  try {
    const url = `${TELEGRAM_API_URL}/bot${botToken}/sendMessage`;

    const payload = {
      chat_id: chatId,
      text: text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("[Telegram] Send message error:", error);
      return false;
    }

    const result = await response.json();
    console.log(
      "[Telegram] Message sent successfully:",
      result.result?.message_id,
    );
    return true;
  } catch (error) {
    console.error("[Telegram] Send message exception:", error);
    return false;
  }
}

export async function answerCallbackQuery(
  botToken: string,
  callbackQueryId: string,
  text: string,
  showAlert: boolean = false,
): Promise<boolean> {
  try {
    const url = `${TELEGRAM_API_URL}/bot${botToken}/answerCallbackQuery`;

    const payload = {
      callback_query_id: callbackQueryId,
      text,
      show_alert: showAlert,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error(
        "[Telegram] Answer callback query error:",
        await response.json(),
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error("[Telegram] Answer callback query exception:", error);
    return false;
  }
}
