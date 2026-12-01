/** Minimal HTTP abstraction so adapters can be tested with recorded responses (SPEC §6.9). */
export interface HttpRequest {
  method: 'GET' | 'POST';
  url: string;
  headers: Record<string, string>;
  body?: unknown;
  timeoutMs: number;
}

export interface HttpResponse {
  status: number;
  body: unknown;
}

export interface HttpTransport {
  send(request: HttpRequest): Promise<HttpResponse>;
}

export class HttpTimeoutError extends Error {
  constructor(readonly url: string) {
    super(`HTTP timeout: ${redactUrl(url)}`);
    this.name = 'HttpTimeoutError';
  }
}

/** Real network transport (Node fetch). */
export class FetchTransport implements HttpTransport {
  async send(request: HttpRequest): Promise<HttpResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs);
    try {
      const res = await fetch(request.url, {
        method: request.method,
        headers: { 'content-type': 'application/json', ...request.headers },
        body: request.body === undefined ? undefined : JSON.stringify(request.body),
        signal: controller.signal,
      });
      const text = await res.text();
      let body: unknown = text;
      try {
        body = text.length > 0 ? JSON.parse(text) : null;
      } catch {
        // keep raw text (e.g. HTML error pages)
      }
      return { status: res.status, body };
    } catch (err) {
      if (controller.signal.aborted) throw new HttpTimeoutError(request.url);
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

const SECRET_QUERY_PARAMS = /([?&](?:apiKey|apikey|api_key|key|access_token)=)[^&]+/gi;

/** Removes credentials from URLs before they are logged or recorded. */
export function redactUrl(url: string): string {
  return url.replace(SECRET_QUERY_PARAMS, '$1[REDACTED]');
}

export interface RecordedExchange {
  request: { method: HttpRequest['method']; url: string; body?: unknown };
  response: HttpResponse;
  /** Real latency observed when recording (replays are instantaneous). */
  durationMs?: number;
}

/** Wraps a transport and keeps every exchange (without credentials) for later replay. */
export class RecordingTransport implements HttpTransport {
  readonly exchanges: RecordedExchange[] = [];

  constructor(private readonly inner: HttpTransport) {}

  async send(request: HttpRequest): Promise<HttpResponse> {
    const t0 = Date.now();
    const response = await this.inner.send(request);
    this.exchanges.push({
      request: { method: request.method, url: redactUrl(request.url), body: request.body },
      response,
      durationMs: Date.now() - t0,
    });
    return response;
  }
}

/** Serves recorded responses in order and fails loudly if requests diverge. */
export class ReplayTransport implements HttpTransport {
  private index = 0;

  constructor(private readonly exchanges: RecordedExchange[]) {}

  send(request: HttpRequest): Promise<HttpResponse> {
    const next = this.exchanges[this.index];
    if (!next) {
      return Promise.reject(new Error(`ReplayTransport: no recorded exchange #${this.index}`));
    }
    if (redactUrl(request.url) !== next.request.url) {
      return Promise.reject(
        new Error(`ReplayTransport: URL mismatch at #${this.index}: ${redactUrl(request.url)}`),
      );
    }
    if (JSON.stringify(request.body) !== JSON.stringify(next.request.body)) {
      return Promise.reject(new Error(`ReplayTransport: request body changed at #${this.index}`));
    }
    this.index += 1;
    return Promise.resolve(next.response);
  }
}
