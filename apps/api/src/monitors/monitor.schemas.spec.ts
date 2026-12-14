import { createMonitorSchema, updateMonitorSchema } from './monitor.schemas';

describe('createMonitorSchema', () => {
  it('applies HTTP defaults and drops an empty keyword', () => {
    expect(
      createMonitorSchema.parse({
        type: 'http',
        name: ' Example ',
        url: 'https://example.com',
        intervalSeconds: 60,
        keyword: '',
      }),
    ).toEqual({
      type: 'http',
      name: 'Example',
      url: 'https://example.com',
      intervalSeconds: 60,
      timeoutMs: 10_000,
      enabled: true,
      expectedStatusCode: 200,
      keyword: undefined,
    });
  });

  it('accepts a TCP monitor', () => {
    expect(
      createMonitorSchema.parse({
        type: 'tcp',
        name: 'db',
        host: 'db.example.com',
        port: 5432,
        intervalSeconds: 30,
      }),
    ).toMatchObject({ type: 'tcp', host: 'db.example.com', port: 5432 });
  });

  it.each([
    ['interval below 30 s', { intervalSeconds: 10 }],
    ['interval above 10 min', { intervalSeconds: 601 }],
    ['non-http URL', { url: 'ftp://example.com' }],
    ['bad status code', { expectedStatusCode: 99 }],
  ])('rejects %s', (_label, override) => {
    const result = createMonitorSchema.safeParse({
      type: 'http',
      name: 'x',
      url: 'https://example.com',
      intervalSeconds: 60,
      ...override,
    });
    expect(result.success).toBe(false);
  });

  it('rejects an unknown type', () => {
    expect(
      createMonitorSchema.safeParse({
        type: 'ping',
        name: 'x',
        intervalSeconds: 60,
      }).success,
    ).toBe(false);
  });
});

describe('updateMonitorSchema', () => {
  it('rejects unknown fields such as type', () => {
    expect(updateMonitorSchema.safeParse({ type: 'tcp' }).success).toBe(false);
  });
});
