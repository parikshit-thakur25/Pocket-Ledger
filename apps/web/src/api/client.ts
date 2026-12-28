export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string[] | undefined> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const TRANSIENT_STATUSES = new Set([502, 503, 504]);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const isAuthAttempt = path === '/api/auth/login' || path === '/api/auth/register';
  const maxAttempts = method === 'GET' ? 3 : isAuthAttempt ? 2 : 1;

  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(path, {
        ...options,
        credentials: 'same-origin',
        headers: {
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(options.headers as Record<string, string> | undefined),
        },
      });

      if (res.status === 204) {
        return undefined as T;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (TRANSIENT_STATUSES.has(res.status) && attempt < maxAttempts) {
          await sleep(2500 * attempt);
          continue;
        }
        const fallbackMsg = TRANSIENT_STATUSES.has(res.status)
          ? 'The server is waking up. Please try again in a few seconds.'
          : 'Unable to complete request. Please try again.';
        throw new ApiError(
          res.status,
          data?.error?.code ?? 'REQUEST_FAILED',
          data?.error?.message ?? fallbackMsg,
          data?.error?.fields ?? {},
        );
      }
      return data as T;
    } catch (err) {
      lastErr = err;
      if (err instanceof ApiError) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await sleep(2500 * attempt);
        continue;
      }
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        'Could not reach the server. Please check your connection and try again.',
      );
    }
  }

  throw lastErr;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', body: body !== undefined ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
