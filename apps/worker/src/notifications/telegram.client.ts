import { Inject, Injectable } from '@nestjs/common';
import { request } from 'undici';
import { WORKER_CONFIG, type WorkerConfig } from '../config';

const TIMEOUT_MS = 10_000;

export class TelegramError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TelegramError';
  }
}

/** Minimal Telegram Bot API client (sendMessage only). */
@Injectable()
export class TelegramClient {
  constructor(@Inject(WORKER_CONFIG) private readonly config: WorkerConfig) {}

  get enabled(): boolean {
    return Boolean(this.config.TELEGRAM_BOT_TOKEN);
  }

  async sendMessage(chatId: string, html: string): Promise<void> {
    const token = this.config.TELEGRAM_BOT_TOKEN;
    if (!token) throw new TelegramError('TELEGRAM_BOT_TOKEN is not set');

    let statusCode: number;
    let body: { ok?: boolean; description?: string } | undefined;
    try {
      const response = await request(
        `${this.config.TELEGRAM_API_URL}/bot${token}/sendMessage`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: html,
            parse_mode: 'HTML',
            link_preview_options: { is_disabled: true },
          }),
          headersTimeout: TIMEOUT_MS,
          bodyTimeout: TIMEOUT_MS,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      statusCode = response.statusCode;
      body = (await response.body.json().catch(() => undefined)) as typeof body;
    } catch (error) {
      // The request URL contains the bot token: never let it reach the logs.
      throw new TelegramError(
        redact(String((error as Error)?.message ?? error), token),
      );
    }

    if (statusCode >= 300 || body?.ok !== true) {
      throw new TelegramError(
        `Telegram API returned ${statusCode}: ${redact(body?.description ?? 'unknown error', token)}`,
      );
    }
  }
}

function redact(text: string, secret: string): string {
  return text.split(secret).join('***');
}
