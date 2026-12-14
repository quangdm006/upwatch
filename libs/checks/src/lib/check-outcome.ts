/** Result of one check, whatever its type. */
export interface CheckOutcome {
  ok: boolean;
  /** Time until the response headers (HTTP) or the TCP connection was established. */
  latencyMs: number;
  /** HTTP only. */
  statusCode?: number;
  /** Human-readable reason when `ok` is false. */
  error?: string;
}

export function elapsedMs(startedAt: bigint): number {
  return Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6);
}

/** Turns a low-level error into a short, user-facing reason. */
export function describeError(error: unknown, timeoutMs: number): string {
  // Duck-typed: AbortSignal.timeout() rejects with a DOMException, not always an Error.
  if (typeof error !== 'object' || error === null) return String(error);
  const { name, message, code, cause } = error as {
    name?: string;
    message?: string;
    code?: string;
    cause?: { code?: string };
  };
  if (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    code === 'UND_ERR_HEADERS_TIMEOUT' ||
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'UND_ERR_BODY_TIMEOUT'
  ) {
    return `timeout after ${timeoutMs} ms`;
  }
  const finalCode = code ?? cause?.code;
  const text = message || name || 'unknown error';
  return finalCode ? `${finalCode}: ${text}` : text;
}
