/**
 * Test helper: a RabbitMQ for integration tests.
 * Uses RABBITMQ_TEST_URL when set, otherwise starts a throw-away container with
 * testcontainers (needs Docker).
 */
export interface TestRabbitMq {
  url: string;
  stop(): Promise<void>;
}

export async function startTestRabbitMq(): Promise<TestRabbitMq> {
  const external = process.env['RABBITMQ_TEST_URL'];
  if (external) {
    return { url: external, stop: async () => undefined };
  }

  const { RabbitMQContainer } = await import('@testcontainers/rabbitmq');
  const container = await new RabbitMQContainer('rabbitmq:3.13-alpine').start();
  return {
    url: container.getAmqpUrl(),
    stop: async () => {
      await container.stop();
    },
  };
}
