import {
  ApiError,
  apiFetch,
  errorMessage,
  setUnauthorizedHandler,
  tokenStore,
} from './client';

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('apiFetch', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('sends the token and JSON body', async () => {
    tokenStore.set('abc');
    const fetchMock = mockFetch(201, { id: '1' });

    await expect(
      apiFetch('/monitors', { method: 'POST', body: { a: 1 } }),
    ).resolves.toEqual({ id: '1' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/monitors');
    expect(init.headers).toMatchObject({
      authorization: 'Bearer abc',
      'content-type': 'application/json',
    });
    expect(init.body).toBe('{"a":1}');
  });

  it('turns validation errors into a readable message', async () => {
    mockFetch(400, {
      message: 'Validation failed',
      issues: [{ path: 'url', message: 'must be a URL' }],
    });
    const error = await apiFetch('/monitors').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(errorMessage(error)).toBe('url: must be a URL');
  });

  it('logs out on 401 when a token was sent', async () => {
    tokenStore.set('expired');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockFetch(401, { message: 'Unauthorized' });

    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalled();
  });
});
