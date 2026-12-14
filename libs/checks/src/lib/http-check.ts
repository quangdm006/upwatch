import { Agent, interceptors, request, type Dispatcher } from 'undici';
import {
  describeError,
  elapsedMs,
  type CheckOutcome,
} from './check-outcome.js';

export interface HttpCheckOptions {
  url: string;
  expectedStatusCode: number;
  /** When set, the response body must contain this text. */
  keyword?: string;
  timeoutMs: number;
}

/** Only this much of the body is searched for the keyword. */
export const MAX_BODY_BYTES = 1024 * 1024;
const USER_AGENT = 'UpWatch/1.0 (uptime monitor)';

/** Shared connection pool; follows up to 5 redirects. */
const defaultDispatcher: Dispatcher = new Agent({
  keepAliveTimeout: 10_000,
}).compose(interceptors.redirect({ maxRedirections: 5 }));

/**
 * GETs the URL and checks the status code (and the keyword, if any).
 * Never throws: every failure becomes `{ ok: false, error }`.
 */
export async function runHttpCheck(
  options: HttpCheckOptions,
  dispatcher: Dispatcher = defaultDispatcher,
): Promise<CheckOutcome> {
  const { url, expectedStatusCode, keyword, timeoutMs } = options;
  const startedAt = process.hrtime.bigint();
  try {
    const response = await request(url, {
      method: 'GET',
      dispatcher,
      headers: { 'user-agent': USER_AGENT, accept: '*/*' },
      headersTimeout: timeoutMs,
      bodyTimeout: timeoutMs,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = elapsedMs(startedAt);
    const { statusCode } = response;

    if (statusCode !== expectedStatusCode) {
      await response.body.dump();
      return {
        ok: false,
        latencyMs,
        statusCode,
        error: `expected status ${expectedStatusCode}, got ${statusCode}`,
      };
    }

    if (keyword) {
      const body = await readLimited(response.body, MAX_BODY_BYTES);
      if (!body.includes(keyword)) {
        return {
          ok: false,
          latencyMs,
          statusCode,
          error: `keyword "${keyword}" not found`,
        };
      }
    } else {
      await response.body.dump();
    }
    return { ok: true, latencyMs, statusCode };
  } catch (error) {
    return {
      ok: false,
      latencyMs: elapsedMs(startedAt),
      error: describeError(error, timeoutMs),
    };
  }
}

async function readLimited(
  body: AsyncIterable<Buffer>,
  limit: number,
): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of body) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= limit) break; // leaving the loop destroys the stream
  }
  return Buffer.concat(chunks).subarray(0, limit).toString('utf8');
}
