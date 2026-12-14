import {
  MessageHandlerErrorBehavior,
  type RabbitMQConfig,
} from '@golevelup/nestjs-rabbitmq';
import {
  CHECK_JOBS_QUEUE_ARGUMENTS,
  EXCHANGES,
  QUEUES,
  ROUTING_KEYS,
} from './topology.js';

export interface RabbitMqOptions {
  /** Unacknowledged messages a consumer may hold at once (worker concurrency). */
  prefetchCount?: number;
}

/**
 * RabbitMQ settings shared by scheduler and worker. Both declare the full topology
 * (idempotent), so either can start first.
 */
export function createRabbitMqConfig(
  uri: string,
  { prefetchCount = 10 }: RabbitMqOptions = {},
): RabbitMQConfig {
  return {
    uri,
    prefetchCount,
    exchanges: [
      { name: EXCHANGES.main, type: 'direct', options: { durable: true } },
      {
        name: EXCHANGES.deadLetter,
        type: 'direct',
        options: { durable: true },
      },
    ],
    queues: [
      {
        name: QUEUES.checkJobs,
        exchange: EXCHANGES.main,
        routingKey: ROUTING_KEYS.checkJob,
        options: { durable: true, arguments: CHECK_JOBS_QUEUE_ARGUMENTS },
      },
      {
        name: QUEUES.checkJobsDeadLetter,
        exchange: EXCHANGES.deadLetter,
        routingKey: ROUTING_KEYS.checkJob,
        options: { durable: true },
      },
    ],
    // A handler that throws rejects the message without requeue: it goes to the DLQ
    // instead of being retried forever.
    defaultSubscribeErrorBehavior: MessageHandlerErrorBehavior.NACK,
    // Start only once connected; crash (and get restarted) if the broker stays unreachable.
    connectionInitOptions: { wait: true, timeout: 30_000, reject: true },
  };
}
