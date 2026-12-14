import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/mongodb';
import { User, type Incident, type Monitor } from '@upwatch/entities';
import { Counter, metricsRegistry } from '@upwatch/observability';
import type { IncidentEvent } from '../checks/evaluate';
import {
  incidentOpenedMessage,
  incidentResolvedMessage,
} from './incident-messages';
import { TelegramClient } from './telegram.client';

const notificationsTotal = new Counter({
  name: 'upwatch_notifications_total',
  help: 'Incident notifications, by result (sent, skipped, failed)',
  labelNames: ['channel', 'result'] as const,
  registers: [metricsRegistry],
});

/**
 * Sends Telegram messages when an incident opens or resolves.
 * Best effort: a failed notification is logged and counted, never thrown, so it cannot
 * make the check job fail.
 */
@Injectable()
export class IncidentNotifier {
  private readonly logger = new Logger(IncidentNotifier.name);

  constructor(
    private readonly em: EntityManager,
    private readonly telegram: TelegramClient,
  ) {}

  async notify(
    event: IncidentEvent,
    monitor: Monitor,
    incident: Incident,
  ): Promise<void> {
    const owner = await this.em.fork().findOne(User, { id: monitor.owner.id });
    const chatId = owner?.telegramChatId;
    if (!this.telegram.enabled || !chatId) {
      notificationsTotal.inc({ channel: 'telegram', result: 'skipped' });
      return;
    }

    const text =
      event === 'opened'
        ? incidentOpenedMessage(monitor, incident)
        : incidentResolvedMessage(monitor, incident);
    try {
      await this.telegram.sendMessage(chatId, text);
      notificationsTotal.inc({ channel: 'telegram', result: 'sent' });
    } catch (error) {
      notificationsTotal.inc({ channel: 'telegram', result: 'failed' });
      this.logger.warn(
        `Telegram notification for monitor ${monitor.id} failed: ${(error as Error).message}`,
      );
    }
  }
}
