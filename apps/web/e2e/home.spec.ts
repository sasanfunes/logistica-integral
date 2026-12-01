import { expect, test } from '@playwright/test';

test('home page renders in Spanish', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Logística Integral');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-HN');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('FLETES EN CONTROL.');
  await expect(page.getByRole('img', { name: 'Logística Integral' }).first()).toBeVisible();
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

test('design-system fonts are self-hosted and loaded', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) external.push(r.url());
  });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => ({
    archivo: document.fonts.check('16px Archivo'),
    black: document.fonts.check('16px "Archivo Black"'),
  }));
  expect(loaded).toEqual({ archivo: true, black: true });
  expect(external).toEqual([]);
});

test('design-system reference page renders the components', async ({ page }) => {
  await page.goto('/diseno');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Componentes implementados' }),
  ).toBeVisible();
  await expect(page.getByLabel('RTN')).toHaveAttribute('aria-invalid', 'true');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
