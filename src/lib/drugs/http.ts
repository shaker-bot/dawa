export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** GETs JSON with a timeout. A 404 resolves to `null`, since both drug APIs use it for "no results". */
export async function getJson<T>(url: string, timeoutMs = 15000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new HttpError(`Request failed (${res.status})`, res.status);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
