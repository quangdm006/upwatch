import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
} from '@nestjs/common';
import {
  AmqpConnection,
  Nack,
  RabbitSubscribe,
} from '@golevelup/nestjs-rabbitmq';
import {
  CHECK_JOBS_QUEUE_ARGUMENTS,
  EXCHANGES,
  parseCheckJobMessage,
  QUEUES,
  ROUTING_KEYS,
} from '@upwatch/messaging';
import { ReadinessService } from '@upwatch/observability';
import { CheckProcessor } from './check-processor.service';

/** How long SIGTERM waits for in-flight checks (checks time out after 30 s at most). */
const DRAIN_TIMEOUT_MS = 35_000;

/**
 * Consumes check.jobs with manual ack (prefetch-limited by the channel).
 * Returning normally acks; Nack(false) or a thrown error dead-letters to check.jobs.dlq.
 */
@Injectable()
export class CheckJobConsumer implements BeforeApplicationShutdown {
  private readonly logger = new Logger(CheckJobConsumer.name);
  private inFlight = 0;

  constructor(
    private readonly processor: CheckProcessor,
    private readonly amqp: AmqpConnection,
    private readonly readiness: ReadinessService,
  ) {}

  @RabbitSubscribe({
    exchange: EXCHANGES.main,
    routingKey: ROUTING_KEYS.checkJob,
    queue: QUEUES.checkJobs,
    queueOptions: { durable: true, arguments: CHECK_JOBS_QUEUE_ARGUMENTS },
  })
  async handle(payload: unknown): Promise<void | Nack> {
    let job;
    try {
      job = parseCheckJobMessage(payload);
    } catch {
      this.logger.warn('Malformed check job sent to the dead-letter queue');
      return new Nack(false);
    }

    this.inFlight++;
    try {
      await this.processor.process(job);
    } finally {
      this.inFlight--;
    }
  }

  /** SIGTERM: stop taking new jobs, then wait for in-flight checks to finish. */
  async beforeApplicationShutdown(): Promise<void> {
    this.readiness.markShuttingDown();
    for (const tag of this.amqp.consumerTags) {
      await this.amqp.cancelConsumer(tag).catch(() => undefined);
    }
    const deadline = Date.now() + DRAIN_TIMEOUT_MS;
    while (this.inFlight > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    this.logger.log(
      this.inFlight === 0
        ? 'All in-flight checks finished'
        : `Shutting down with ${this.inFlight} unfinished checks (they will be redelivered)`,
    );
  }
}
