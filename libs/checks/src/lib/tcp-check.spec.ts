import { createServer, type AddressInfo, type Server } from 'node:net';
import { runTcpCheck } from './tcp-check.js';

describe('runTcpCheck', () => {
  let server: Server;
  let port: number;

  beforeAll(async () => {
    server = createServer((socket) => socket.end());
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('passes when the port accepts connections', async () => {
    expect(
      await runTcpCheck({ host: '127.0.0.1', port, timeoutMs: 1_000 }),
    ).toMatchObject({ ok: true });
  });

  it('fails when the connection is refused', async () => {
    const outcome = await runTcpCheck({
      host: '127.0.0.1',
      port: 1,
      timeoutMs: 1_000,
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toContain('ECONNREFUSED');
  });
});
