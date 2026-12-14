import {
  Inject,
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
} from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { EntityManager } from '@mikro-orm/mongodb';
import { Monitor } from '@upwatch/entities';
import {
  EXCHANGES,
  ROUTING_KEYS,
  type CheckJobMessage,
} from '@upwatch/messaging';
import { SCHEDULER_CONFIG, type SchedulerConfig } from '../config';
import { dueMonitors, jobsPublished, tickDuration } from './scheduler.metrics';

/**
 * Every second, publishes one check job per monitor whose nextCheckAt has passed,
 * then pushes nextCheckAt one interval ahead.
 * Must run as exactly ONE replica, or monitors would be checked twice.
 */
@Injectable()
export class SchedulerService implements BeforeApplicationShutdown {
  private readonly logger = new Logger(SchedulerService.name);
  private currentTick: Promise<number> | null = null;
  private stopping = false;

  constructor(
    private readonly em: EntityManager,
    private readonly amqp: AmqpConnection,
    @Inject(SCHEDULER_CONFIG) private readonly config: SchedulerConfig,
  ) {}

  @Interval('dispatch-due-monitors', 1000)
  async tick(): Promise<void> {
    // Skip if the previous tick is still running (slow MongoDB/RabbitMQ).
    if (this.currentTick || this.stopping) return;
    const endTimer = tickDuration.startTimer();
    this.currentTick = this.dispatchDueMonitors();
    try {
      await this.currentTick;
    } catch (error) {
      this.logger.error(error);
    } finally {
      this.currentTick = null;
      endTimer();
    }
  }

  /** Returns how many jobs were published. */
  async dispatchDueMonitors(now = new Date()): Promise<number> {
    const em = this.em.fork();
    const due = await em.find(
      Monitor,
      { enabled: true, nextCheckAt: { $lte: now } },
      {
        fields: ['intervalSeconds'],
        orderBy: { nextCheckAt: 'asc' },
        limit: this.config.SCHEDULER_BATCH_SIZE,
      },
    );
    dueMonitors.set(due.length);

    for (const monitor of due) {
      // Move nextCheckAt first: if publishing fails, one check is skipped,
      // which is better than a burst of duplicates.
      await em.nativeUpdate(
        Monitor,
        { id: monitor.id },
        {
          nextCheckAt: new Date(now.getTime() + monitor.intervalSeconds * 1000),
        },
      );
      const job: CheckJobMessage = {
        monitorId: monitor.id,
        scheduledAt: now.toISOString(),
      };
      await this.amqp.publish(EXCHANGES.main, ROUTING_KEYS.checkJob, job, {
        persistent: true,
        contentType: 'application/json',
      });
      jobsPublished.inc();
    }
    if (due.length > 0) {
      this.logger.debug(`Published ${due.length} check jobs`);
    }
    return due.length;
  }

  /** SIGTERM: stop ticking and let the running tick finish. */
  async beforeApplicationShutdown(): Promise<void> {
    this.stopping = true;
    await this.currentTick?.catch(() => undefined);
  }
}
