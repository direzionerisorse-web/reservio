// lib/utils/telegram.ts
// Telegram Bot API client semplice

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const TELEGRAM_API_BASE = 'https://api.telegram.org'

export type TelegramMessageType = 'text' | 'photo' | 'document'

export type TelegramSendOptions = {
  parse_mode?: 'HTML' | 'Markdown' | 'MarkdownV2'
  disable_web_page_preview?: boolean
  reply_markup?: any
}

export type TelegramSendPhotoOptions = TelegramSendOptions & {
  caption?: string
}

class TelegramError extends Error {
  constructor(
    public statusCode: number,
    public telegramResponse: any,
    message: string
  ) {
    super(message)
    this.name = 'TelegramError'
  }
}

/**
 * Invia messaggio testo a un utente Telegram
 */
export async function sendTelegramMessage(
  userId: string | number,
  text: string,
  options?: TelegramSendOptions
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  if (!TELEGRAM_BOT_TOKEN) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN not configured' }
  }

  try {
    const url = `${TELEGRAM_API_BASE}/bot${TELEGRAM_BOT_TOKEN}/sendMessage`

    const payload: Record<string, any> = {
      chat_id: String(userId),
      text: text.slice(0, 4096), // Telegram limit
      parse_mode: options?.parse_mode || 'HTML',
      disable_web_page_preview: options?.disable_web_page_preview ?? true,
      ...options,
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok || !data.ok) {
      console.error('Telegram sendMessage error:', data)
      return {
        ok: false,
        error: data.description || 'Failed to send Telegram message',
      }
    }

    return { ok: true, messageId: data.result?.message_id }
  } catch (err: any) {
    console.error('Telegram sendMessage exception:', err)
    return { ok: false, error: err?.message || 'Telegram send error' }
  }
}

/**
 * Invia foto (QR code) a un utente Telegram
 */
export async function sendTelegramPhoto(
  userId: string | number,
  photoUrl: string,
  options?: TelegramSendPhotoOptions
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  if (!TELEGRAM_BOT_TOKEN) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN not configured' }
  }

  try {
    const url = `${TELEGRAM_API_BASE}/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`

    const payload: Record<string, any> = {
      chat_id: String(userId),
      photo: photoUrl, // URL della foto
      caption: options?.caption ? options.caption.slice(0, 1024) : undefined, // Telegram limit
      parse_mode: options?.parse_mode || 'HTML',
    }

    // Aggiungi altre opzioni se presenti
    if (options?.disable_web_page_preview !== undefined) {
      payload.disable_web_page_preview = options.disable_web_page_preview
    }
    if (options?.reply_markup) {
      payload.reply_markup = options.reply_markup
    }

    // Remove undefined fields - FIX TypeScript error
    Object.entries(payload).forEach(([key, value]) => {
      if (value === undefined) {
        delete payload[key as keyof typeof payload]
      }
    })

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok || !data.ok) {
      console.error('Telegram sendPhoto error:', data)
      return {
        ok: false,
        error: data.description || 'Failed to send Telegram photo',
      }
    }

    return { ok: true, messageId: data.result?.message_id }
  } catch (err: any) {
    console.error('Telegram sendPhoto exception:', err)
    return { ok: false, error: err?.message || 'Telegram photo send error' }
  }
}

/**
 * Invia foto + caption in un unico messaggio
 */
export async function sendTelegramPhotoWithCaption(
  userId: string | number,
  photoUrl: string,
  caption: string,
  options?: Omit<TelegramSendPhotoOptions, 'caption'>
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  return sendTelegramPhoto(userId, photoUrl, {
    ...options,
    caption,
  })
}