import { describe, expect, it } from 'vitest';
import {
  type HttpRequest,
  type HttpTransport,
  RecordingTransport,
  redactUrl,
  ReplayTransport,
} from './transport';

const fake: HttpTransport = {
  send: (req) => Promise.resolve({ status: 200, body: { echo: req.body } }),
};

const req = (body: unknown): HttpRequest => ({
  method: 'POST',
  url: 'https://api.example.com/v8/matrix?async=false&apiKey=SECRET123',
  headers: { authorization: 'Bearer SECRET' },
  body,
  timeoutMs: 1000,
});

describe('http transport', () => {
  it('redacts credentials in URLs', () => {
    expect(redactUrl('https://x/y?apiKey=abc&z=1')).toBe('https://x/y?apiKey=[REDACTED]&z=1');
  });

  it('records exchanges without secrets and replays them', async () => {
    const recorder = new RecordingTransport(fake);
    await recorder.send(req({ a: 1 }));
    const recorded = JSON.stringify(recorder.exchanges);
    expect(recorded).not.toContain('SECRET');

    const replay = new ReplayTransport(recorder.exchanges);
    await expect(replay.send(req({ a: 1 }))).resolves.toEqual({
      status: 200,
      body: { echo: { a: 1 } },
    });
  });

  it('fails when a replayed request differs from the recording', async () => {
    const recorder = new RecordingTransport(fake);
    await recorder.send(req({ a: 1 }));
    const replay = new ReplayTransport(recorder.exchanges);
    await expect(replay.send(req({ a: 2 }))).rejects.toThrow(/body changed/);
  });
});
