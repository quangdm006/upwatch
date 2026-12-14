import { ReadinessService } from './readiness.service.js';

describe('ReadinessService', () => {
  it('is ready when every check passes', async () => {
    const service = new ReadinessService();
    service.register('mongo', () => undefined);
    service.register('rabbitmq', async () => undefined);

    await expect(service.report()).resolves.toEqual({
      status: 'ok',
      checks: { mongo: 'ok', rabbitmq: 'ok' },
    });
  });

  it('is not ready when a check fails', async () => {
    const service = new ReadinessService();
    service.register('mongo', () => undefined);
    service.register('rabbitmq', async () => {
      throw new Error('down');
    });

    await expect(service.report()).resolves.toEqual({
      status: 'error',
      checks: { mongo: 'ok', rabbitmq: 'error' },
    });
  });

  it('is not ready while shutting down', async () => {
    const service = new ReadinessService();
    service.markShuttingDown();

    await expect(service.report()).resolves.toMatchObject({ status: 'error' });
  });
});
