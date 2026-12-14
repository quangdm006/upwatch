import { connect } from 'node:net';
import {
  describeError,
  elapsedMs,
  type CheckOutcome,
} from './check-outcome.js';

export interface TcpCheckOptions {
  host: string;
  port: number;
  timeoutMs: number;
}

/** Opens a TCP connection and closes it right away. Never throws. */
export function runTcpCheck({
  host,
  port,
  timeoutMs,
}: TcpCheckOptions): Promise<CheckOutcome> {
  const startedAt = process.hrtime.bigint();
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (outcome: CheckOutcome) => {
      socket.destroy();
      resolve(outcome);
    };
    socket.setTimeout(timeoutMs, () =>
      finish({
        ok: false,
        latencyMs: elapsedMs(startedAt),
        error: `timeout after ${timeoutMs} ms`,
      }),
    );
    socket.once('connect', () =>
      finish({ ok: true, latencyMs: elapsedMs(startedAt) }),
    );
    socket.once('error', (error) =>
      finish({
        ok: false,
        latencyMs: elapsedMs(startedAt),
        error: describeError(error, timeoutMs),
      }),
    );
  });
}
