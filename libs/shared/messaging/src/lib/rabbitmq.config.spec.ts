import { createRabbitMqConfig } from './rabbitmq.config.js';

describe('createRabbitMqConfig', () => {
  const config = createRabbitMqConfig('amqp://localhost', { prefetchCount: 5 });

  it('dead-letters rejected check jobs', () => {
    const checkJobs = config.queues?.find((q) => q.name === 'check.jobs');
    expect(checkJobs?.options?.arguments).toEqual({
      'x-dead-letter-exchange': 'upwatch.dlx',
      'x-dead-letter-routing-key': 'check.job',
    });
    expect(
      config.queues?.find((q) => q.name === 'check.jobs.dlq')?.exchange,
    ).toBe('upwatch.dlx');
  });

  it('limits prefetch', () => {
    expect(config.prefetchCount).toBe(5);
  });
});
