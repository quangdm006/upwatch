import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { runHttpCheck } from './http-check.js';

describe('runHttpCheck', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createServer((req, res) => {
      switch (req.url) {
        case '/ok':
          res.end('<h1>Hello UpWatch</h1>');
          break;
        case '/error':
          res.statusCode = 500;
          res.end('boom');
          break;
        case '/redirect':
          res.writeHead(302, { location: '/ok' }).end();
          break;
        case '/slow':
          setTimeout(() => res.end('late'), 1_000).unref();
          break;
        default:
          res.statusCode = 404;
          res.end();
      }
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  const check = (
    path: string,
    extra: {
      expectedStatusCode?: number;
      keyword?: string;
      timeoutMs?: number;
    } = {},
  ) =>
    runHttpCheck({
      url: `${baseUrl}${path}`,
      expectedStatusCode: 200,
      timeoutMs: 1_000,
      ...extra,
    });

  it('passes on the expected status', async () => {
    const outcome = await check('/ok');
    expect(outcome).toMatchObject({ ok: true, statusCode: 200 });
    expect(outcome.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('fails on another status', async () => {
    expect(await check('/error')).toMatchObject({
      ok: false,
      statusCode: 500,
      error: 'expected status 200, got 500',
    });
  });

  it('accepts a custom expected status', async () => {
    expect(await check('/error', { expectedStatusCode: 500 })).toMatchObject({
      ok: true,
    });
  });

  it('checks the keyword', async () => {
    expect(await check('/ok', { keyword: 'Hello UpWatch' })).toMatchObject({
      ok: true,
    });
    expect(await check('/ok', { keyword: 'Goodbye' })).toMatchObject({
      ok: false,
      error: 'keyword "Goodbye" not found',
    });
  });

  it('follows redirects', async () => {
    expect(await check('/redirect')).toMatchObject({
      ok: true,
      statusCode: 200,
    });
  });

  it('times out', async () => {
    expect(await check('/slow', { timeoutMs: 200 })).toMatchObject({
      ok: false,
      error: 'timeout after 200 ms',
    });
  });

  it('reports connection errors', async () => {
    const outcome = await runHttpCheck({
      url: 'http://127.0.0.1:1',
      expectedStatusCode: 200,
      timeoutMs: 1_000,
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toContain('ECONNREFUSED');
  });
});
