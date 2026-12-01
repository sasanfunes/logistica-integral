import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';

function makeApp() {
  return createApp({ logger: { error: vi.fn() }, version: 'test' });
}

describe('planner HTTP app', () => {
  it('reports health', async () => {
    const res = await makeApp().request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', service: 'planner', version: 'test' });
  });

  it('returns the uniform Spanish error envelope for unknown routes', async () => {
    const res = await makeApp().request('/no-existe');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'not_found', message: 'Recurso no encontrado.' },
    });
  });

  it('hides internal errors behind a generic message', async () => {
    const logger = { error: vi.fn() };
    const app = createApp({ logger, version: 'test' });
    app.get('/boom', () => {
      throw new Error('secret internal detail');
    });
    const res = await app.request('/boom');
    expect(res.status).toBe(500);
    const body = JSON.stringify(await res.json());
    expect(body).toContain('internal_error');
    expect(body).not.toContain('secret internal detail');
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
