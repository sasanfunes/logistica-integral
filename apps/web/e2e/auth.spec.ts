import { expect, test } from '@playwright/test';
import { MAILPIT_URL, requireSupabase, signIn, USERS } from './support/auth';

test.beforeEach(() => requireSupabase());

test('protected pages send signed-out visitors to the sign-in page', async ({ page }) => {
  await page.goto('/inicio');
  await expect(page).toHaveURL(/\/acceso$/);
  await page.goto('/administracion/sitios?q=cortes');
  await expect(page).toHaveURL(/\/acceso\?siguiente=%2Fadministracion%2Fsitios%3Fq%3Dcortes$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inicia sesión');
});

test('wrong password shows a Spanish message and keeps the e-mail', async ({ page }) => {
  await page.goto('/acceso');
  await page.getByLabel('Correo').fill(USERS.planner);
  await page.getByLabel('Contraseña').fill('no-es-la-clave');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'El correo o la contraseña no coinciden',
  );
  await expect(page.getByLabel('Correo')).toHaveValue(USERS.planner);
});

test('invalid e-mail is explained next to the field', async ({ page }) => {
  await page.goto('/acceso');
  await page.getByLabel('Correo').fill('sin-arroba');
  await page.getByLabel('Contraseña').fill('x');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByLabel('Correo')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Escribe un correo válido')).toBeVisible();
});

test('admin signs in, sees every section and signs out', async ({ page }) => {
  await signIn(page, USERS.admin);
  await expect(page.getByRole('banner')).toContainText('Hola, Administración');
  await expect(
    page.getByRole('navigation', { name: 'Módulos' }).getByRole('heading', { level: 3 }),
  ).toHaveText(['Panel de administración']);
  await page.goto('/administracion');
  const panel = page.getByRole('navigation', { name: 'Administración' });
  for (const name of [
    'Sitios',
    'Camiones',
    'Perfiles de costo',
    'Parámetros',
    'Usuarios y permisos',
  ]) {
    await expect(panel.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  // Signed-in users skip the sign-in page.
  await page.goto('/acceso');
  await expect(page).toHaveURL(/\/inicio/);
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Cerraste sesión.');
  await page.goto('/inicio');
  await expect(page).toHaveURL(/\/acceso/);
});

test('after signing in the user returns to the page they asked for', async ({ page }) => {
  await page.goto('/acceso?siguiente=%2Finicio%3Faviso%3Dsin-permiso');
  await page.getByLabel('Correo').fill(USERS.manager);
  await page.getByLabel('Contraseña').fill('Prueba-Local-2026');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/inicio\?aviso=sin-permiso$/);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('No tienes permiso');
});

test('an external "siguiente" never redirects off-site', async ({ page }) => {
  await page.goto('/acceso?siguiente=%2F%2Fevil.example%2Fx');
  await page.getByLabel('Correo').fill(USERS.planner);
  await page.getByLabel('Contraseña').fill('Prueba-Local-2026');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/inicio$/);
});

test('planner does not see costs nor users', async ({ page }) => {
  await signIn(page, USERS.planner);
  await page.goto('/administracion');
  const panel = page.getByRole('navigation', { name: 'Administración' });
  await expect(panel.getByRole('heading', { name: 'Camiones', exact: true })).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Perfiles de costo' })).toHaveCount(0);
  await expect(panel.getByRole('heading', { name: 'Usuarios y permisos' })).toHaveCount(0);
});

test('company viewer only sees its company sections', async ({ page }) => {
  await signIn(page, USERS.odessa);
  await page.goto('/administracion');
  await expect(
    page.getByRole('navigation', { name: 'Administración' }).getByRole('heading', { level: 2 }),
  ).toHaveText(['Sitios', 'Productos', 'Categorías', 'Empresas']);
});

test('driver is pointed to the driver app', async ({ page }) => {
  await signIn(page, USERS.driver);
  await expect(page.getByRole('main').getByRole('status')).toContainText('app del chofer');
  await expect(page.getByRole('navigation', { name: 'Módulos' })).toHaveCount(0);
});

test('the administration panel opens from home and back goes one level up', async ({ page }) => {
  await signIn(page, USERS.admin);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page
    .getByRole('navigation', { name: 'Módulos' })
    .getByRole('link', { name: /^Panel de administración/ })
    .click();
  await expect(page).toHaveURL(/\/administracion$/);
  // Inside a module the bar only has the arrow and the module name (no user, no sign-out).
  const banner = page.getByRole('banner');
  await expect(banner).toHaveText('VolverPanel de administración');
  await expect(banner.getByRole('button', { name: 'Salir' })).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Administración' })
    .getByRole('link', { name: /^Camiones/ })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Camiones');
  await expect(banner).toContainText('Camiones');

  // Each arrow leads to the previous step: form → sheet → list → panel → home.
  await page
    .locator('tbody tr')
    .first()
    .getByRole('link', { name: /^Editar/ })
    .click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}\/editar$/);
  await page.getByRole('link', { name: 'Volver' }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}$/);
  await page.getByRole('link', { name: 'Volver' }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones$/);
  await page.getByRole('link', { name: 'Volver' }).click();
  await expect(page).toHaveURL(/\/administracion$/);
  await page.getByRole('link', { name: 'Volver' }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(banner.getByRole('button', { name: 'Salir' })).toBeVisible();
  // Old links still work.
  await page.goto('/catalogos/sitios');
  await expect(page).toHaveURL(/\/administracion\/sitios$/);
});

interface MailpitMessage {
  ID: string;
  To: { Address: string }[];
}

test('password recovery by e-mail link', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Un solo proyecto cambia la contraseña');
  const since = Date.now();
  await page.goto('/acceso/recuperar');
  await page.getByLabel('Correo').fill(USERS.recovery);
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText(
    'Si el correo está registrado',
  );

  // Read the e-mail from the local inbox (Mailpit).
  let link: string | undefined;
  await expect(async () => {
    const res = await request.get(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${USERS.recovery}`)}`,
    );
    const { messages } = (await res.json()) as {
      messages: (MailpitMessage & { Created: string })[];
    };
    const latest = messages.find((m) => Date.parse(m.Created) >= since - 1000);
    expect(latest).toBeDefined();
    const detail = (await (
      await request.get(`${MAILPIT_URL}/api/v1/message/${latest?.ID}`)
    ).json()) as {
      Subject: string;
      HTML: string;
    };
    expect(detail.Subject).toBe('Restablece tu contraseña de Logística Integral');
    link = /href="([^"]*\/auth\/confirm[^"]*)"/.exec(detail.HTML)?.[1]?.replaceAll('&amp;', '&');
    expect(link).toBeDefined();
  }).toPass({ timeout: 15_000 });

  // The link opens a confirmation page; the token is used only after the button press.
  const url = new URL(link ?? '');
  await page.goto(`${url.pathname}${url.search}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Restablece tu contraseña');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page).toHaveURL(/\/acceso\/nueva-contrasena$/);

  const newPassword = `Nueva-${Date.now()}-Clave`;
  await page.getByLabel('Nueva contraseña').fill('corta');
  await page.getByLabel('Repite la contraseña').fill('corta');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByText('Usa al menos 10 caracteres.')).toBeVisible();

  await page.getByLabel('Nueva contraseña').fill(newPassword);
  await page.getByLabel('Repite la contraseña').fill(newPassword);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page).toHaveURL(/\/inicio\?aviso=contrasena-actualizada$/);
  await expect(page.getByRole('main').getByRole('status').first()).toContainText(
    'Guardamos tu nueva contraseña.',
  );

  // The same link cannot be used twice.
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/acceso\?motivo=sesion-cerrada$/);
  await page.goto(`${url.pathname}${url.search}`);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'El enlace venció o ya se usó',
  );

  await signIn(page, USERS.recovery, newPassword);
});
