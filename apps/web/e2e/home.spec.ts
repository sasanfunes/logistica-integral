import { expect, test } from '@playwright/test';

test('home page renders in Spanish', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Logística Integral');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-HN');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Logística Integral');
});

test('layout fits a phone screen without horizontal scroll', async ({ page }) => {
  await page.goto('/');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('PWA manifest and icons are served', async ({ request }) => {
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  const body = (await manifest.json()) as {
    lang: string;
    display: string;
    icons: { src: string }[];
  };
  expect(body.lang).toBe('es-HN');
  expect(body.display).toBe('standalone');
  for (const icon of body.icons) {
    const res = await request.get(icon.src);
    expect(res.headers()['content-type']).toContain('image/png');
  }
});

test('health endpoint and security headers', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBe(true);
  expect(await res.json()).toMatchObject({ status: 'ok', service: 'web' });
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['x-powered-by']).toBeUndefined();
});
