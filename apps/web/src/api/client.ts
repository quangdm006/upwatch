/** Thin fetch wrapper for the UpWatch API. Same origin: /api is proxied to the api. */

const TOKEN_KEY = 'upwatch.token';

export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export interface ApiIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues: ApiIssue[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Called on any 401 so the app can log out (expired or invalid token). */
let onUnauthorized: () => void = () => undefined;
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const headers: Record<string, string> = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const token = tokenStore.get();
  if (auth && token) headers['authorization'] = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }

  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as
    (T & { message?: string | string[]; issues?: ApiIssue[] }) | null;

  if (!response.ok) {
    if (response.status === 401 && auth && token) onUnauthorized();
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : (data?.message ?? `Request failed (${response.status})`);
    throw new ApiError(response.status, message, data?.issues ?? []);
  }
  return data as T;
}

/** Turns an API error into one readable line, including validation details. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError && error.issues.length > 0) {
    return error.issues
      .map((i) => (i.path ? `${i.path}: ${i.message}` : i.message))
      .join('; ');
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}
