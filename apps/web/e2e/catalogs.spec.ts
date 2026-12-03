import { expect, test, type Page } from '@playwright/test';
import { requireSupabase, signIn, USERS } from './support/auth';

test.beforeEach(() => requireSupabase());

const desktopOnly = (name: string): void =>
  test.skip(name !== 'desktop', 'Cambia datos: solo en el proyecto de escritorio');

/** Unique suffix so repeated local runs do not collide. */
const uid = (): string => Date.now().toString(36).toUpperCase().slice(-6);

async function selectByLabel(page: Page, label: string, option: string | RegExp): Promise<void> {
  // Optional fields add «Opcional» to the label.
  const select = page.getByRole('combobox', { name: new RegExp(`^${label}`) });
  const value = await select.locator('option', { hasText: option }).first().getAttribute('value');
  await select.selectOption(value ?? '');
}

test('manager creates a truck type and a truck, edits, archives and restores it', async ({
  page,
}, info) => {
  desktopOnly(info.project.name);
  const id = uid();
  await signIn(page, USERS.manager);

  await page.goto('/administracion/tipos-de-camion/nuevo');
  await page.getByLabel('Nombre', { exact: true }).fill(`Rastra prueba ${id}`);
  await page.getByLabel('Carrocería').fill('Rastra');
  await page.getByLabel('Carga útil').fill('30,000');
  await page.getByLabel('Volumen útil').fill('90');
  await page.getByLabel('Peso bruto vehicular').fill('45000');
  await page.getByLabel('Largo total').fill('16.5');
  await page.getByLabel('Ancho total').fill('2.6');
  await page.getByLabel('Alto total').fill('4.1');
  await page.getByLabel('Ejes').fill('5');
  await page.getByLabel('Articulado (rastra)').check();
  await page.getByRole('button', { name: 'Crear tipo de camión' }).click();
  await expect(page).toHaveURL(/\/administracion\/tipos-de-camion\?aviso=guardado$/);
  await expect(page.getByRole('row', { name: new RegExp(`Rastra prueba ${id}`) })).toContainText(
    '30 t',
  );

  const plate = `E2E-${id}`;
  await page.goto('/administracion/camiones/nuevo');
  await page.getByLabel('Placa').fill(plate.toLowerCase());
  await selectByLabel(page, 'Tipo de camión', `Rastra prueba ${id}`);
  await selectByLabel(page, 'Región', /Cortés/);
  await selectByLabel(page, 'Sitio base', 'ODS-CHO');
  await page.getByRole('button', { name: 'Crear camión' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Guardamos los cambios.');
  const row = page.getByRole('row', { name: new RegExp(plate) });
  await expect(row).toContainText('Disponible');

  // The gear opens the form; saving shows the record sheet with the new values.
  await row.getByRole('link', { name: /Editar/ }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}\/editar$/);
  await selectByLabel(page, 'Estado', 'En mantenimiento');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}\?aviso=guardado$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(plate);
  await expect(page.locator('dt:text-is("Estado") + dd')).toHaveText('En mantenimiento');
  await page.getByRole('link', { name: 'Volver' }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones$/);
  await expect(page.getByRole('row', { name: new RegExp(plate) })).toContainText(
    'En mantenimiento',
  );

  // The trash icon of the row archives it (after confirming); it can be recovered.
  await page
    .getByRole('row', { name: new RegExp(plate) })
    .getByRole('button', { name: new RegExp(`^Eliminar ${plate}`) })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('lo recuperas en «Ver archivados»');
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones\?aviso=archivado$/);
  await expect(page.getByRole('main').getByRole('status')).toContainText('Archivamos el registro.');
  await expect(page.getByRole('row', { name: new RegExp(plate) })).toHaveCount(0);

  // Archived rows show an eye instead of the gear; a click on the row opens the read-only
  // sheet, which restores it (no «Editar» until then, and the form sends back to the sheet).
  await page.getByRole('link', { name: 'Ver archivados' }).click();
  const archivedRow = page.getByRole('row', { name: new RegExp(plate) });
  await expect(archivedRow.getByRole('link', { name: new RegExp(`^Ver ${plate}`) })).toBeVisible();
  await archivedRow.getByText('Archivado').click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);
  await page.goto(`${page.url()}/editar`);
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Restaurar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones\?aviso=restaurado$/);
  await expect(page.getByRole('row', { name: new RegExp(plate) })).toBeVisible();

  // And the record sheet removes it too.
  await page
    .getByRole('row', { name: new RegExp(plate) })
    .getByRole('link', { name: plate, exact: true })
    .click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page).toHaveURL(/\/administracion\/camiones\?aviso=archivado$/);
  await expect(page.getByRole('main').getByRole('status')).toContainText('Archivamos el registro.');
});

test('validation and database rules are explained in Spanish', async ({ page }, info) => {
  desktopOnly(info.project.name);
  await signIn(page, USERS.manager);

  await page.goto('/administracion/camiones/nuevo');
  await page.getByLabel('Placa').fill('x');
  await page.getByRole('button', { name: 'Crear camión' }).click();
  await expect(page.getByText('Usa de 3 a 15 letras mayúsculas, números o guion.')).toBeVisible();
  await expect(page.getByLabel('Tipo de camión')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Placa')).toHaveValue('x');

  // Duplicate plate (unique constraint) → message on the field.
  await page.getByLabel('Placa').fill('PRUEBA-02A');
  await selectByLabel(page, 'Tipo de camión', /Plataforma/);
  await selectByLabel(page, 'Región', /Cortés/);
  await selectByLabel(page, 'Sitio base', 'ODS-CHO');
  await page.getByRole('button', { name: 'Crear camión' }).click();
  await expect(page.getByText('Ya existe un camión con esa placa.').first()).toBeVisible();

  // Site outside every active region (trigger message).
  await page.goto('/administracion/sitios/nuevo');
  await page.getByLabel('Código').fill(`FUERA-${uid()}`);
  await page.getByLabel('Nombre', { exact: true }).fill('Sitio fuera de región');
  await selectByLabel(page, 'Tipo de sitio', 'Patio');
  await selectByLabel(page, 'Municipio', 'Distrito Central');
  await page.getByLabel('Latitud').fill('14.0723');
  await page.getByLabel('Longitud').fill('-87.1921');
  await page.getByRole('button', { name: 'Crear sitio' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'no está dentro de ninguna región activa',
  );
});

test('unavailability periods are entered in local time on the truck page', async ({
  page,
}, info) => {
  desktopOnly(info.project.name);
  await signIn(page, USERS.manager);
  await page.goto('/administracion/camiones?q=PRUEBA-05');
  await page
    .getByRole('link', { name: /Editar/ })
    .first()
    .click();
  const section = page.locator('section#disponibilidad');
  await section.getByLabel('Desde').fill('2026-12-20T07:30');
  await section.getByLabel('Hasta').fill('2026-12-21T17:00');
  await selectByLabel(page, 'Motivo', 'Mantenimiento');
  await section.getByRole('button', { name: 'Agregar' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Guardamos los cambios.');
  const row = page
    .locator('section#disponibilidad')
    .getByRole('row', { name: /20 dic 2026 · 07:30/ });
  await expect(row).toContainText('21 dic 2026 · 17:00');
  await row.getByRole('button', { name: /^Quitar/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Eliminamos el registro.');
});

test('sites list: name with code and type, municipality and loading days; grouped municipalities', async ({
  page,
}) => {
  await signIn(page, USERS.manager);
  await page.goto('/administracion/sitios');
  const table = page.getByRole('table', { name: 'Sitios' });
  await expect(table.locator('thead th')).toHaveText([
    'Sitio',
    'Empresa',
    'Municipio, departamento',
    'Horario de carga',
    'Estado',
    'Acciones',
  ]);
  const row = table.getByRole('row', { name: /ODS-CHO/ });
  await expect(row.locator('td').first()).toHaveText(
    /Fábrica Odessa \(Choloma\)\s*ODS-CHO · Fábrica/,
  );
  await expect(row).toContainText('Choloma, Cortés');
  await expect(row).toContainText('07:00–17:00');
  await expect(row).toContainText('Lun–Sáb');
  await expect(row.getByRole('link', { name: /^Editar ODS-CHO/ })).toBeVisible();
  await expect(row.getByRole('button', { name: /^Eliminar ODS-CHO/ })).toBeVisible();

  // Everything that can be clicked shows the hand, the whole row included.
  await expect(row).toHaveCSS('cursor', 'pointer');
  await expect(row.getByRole('button', { name: /^Eliminar ODS-CHO/ })).toHaveCSS(
    'cursor',
    'pointer',
  );

  // Cancelling the confirmation changes nothing.
  await row.getByRole('button', { name: /^Eliminar ODS-CHO/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row).toBeVisible();

  // A click anywhere on the row opens the site's read-only sheet.
  await row.getByText('Choloma, Cortés').click();
  await expect(page).toHaveURL(/\/administracion\/sitios\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fábrica Odessa (Choloma)');
  await expect(page.getByRole('main')).toContainText('ODS-CHO · Fábrica');
  for (const name of ['Datos generales', 'Ubicación', 'Carga', 'Tiempos de carga del sitio']) {
    await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
  }
  const fact = (label: string) => page.locator(`dt:text-is("${label}") + dd`);
  await expect(fact('Municipio, departamento')).toHaveText('Choloma, Cortés');
  await expect(fact('Tipo de sitio')).toHaveText('Fábrica');
  await expect(fact('Días de carga')).toHaveText('Lun–Sáb');
  await expect(fact('Horario de carga')).toHaveText('07:00–17:00');
  await expect(page.getByRole('main').getByRole('textbox')).toHaveCount(0);

  // «Editar» opens the form; cancelling returns to the sheet.
  await page.getByRole('link', { name: 'Editar' }).click();
  await expect(page).toHaveURL(/\/administracion\/sitios\/[0-9a-f-]{36}\/editar$/);
  const municipality = page.getByRole('combobox', { name: /^Municipio/ });
  await expect(municipality.locator('option:checked')).toHaveText('Choloma');
  await expect(municipality.locator('optgroup')).toHaveCount(18);
  await expect(municipality.locator('optgroup[label="Cortés"] option')).toHaveCount(12);
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await expect(page).toHaveURL(/\/administracion\/sitios\/[0-9a-f-]{36}$/);
});

test('planner reads catalogs but cannot edit them nor open costs', async ({ page }) => {
  await signIn(page, USERS.planner);
  await page.goto('/administracion/camiones');
  await expect(page.getByRole('link', { name: 'Nuevo camión' })).toHaveCount(0);
  await expect(page.locator('tbody').getByRole('button', { name: /^Eliminar/ })).toHaveCount(0);
  await page.locator('tbody').getByRole('link', { name: /^Ver/ }).first().click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}$/);
  await expect(page.locator('dt:text-is("Placa") + dd')).toHaveText(/\S/);
  await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0);
  // The edit page sends read-only users back to the sheet.
  await page.goto(`${page.url()}/editar`);
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0);
  await page.goto('/administracion/costos');
  await expect(page).toHaveURL(/\/inicio\?aviso=sin-permiso$/);
  await page.goto('/administracion/camiones/nuevo');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Nuevo camión');
});

test('company viewer only sees its own company products and sites', async ({ page }) => {
  await signIn(page, USERS.odessa);
  await page.goto('/administracion/productos');
  const rows = page.getByRole('main').locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(page.getByRole('main').locator('tbody')).not.toContainText('Construnova');
  await page.goto('/administracion/sitios');
  await expect(page.getByRole('main').locator('tbody')).toContainText('ODS-CHO');
  await expect(page.getByRole('main').locator('tbody')).not.toContainText('CNV-SPS');
  await page.goto('/administracion/camiones');
  await expect(page).toHaveURL(/\/inicio\?aviso=sin-permiso$/);
});

test('catalog list fits a phone screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'Solo en teléfono');
  await signIn(page, USERS.admin);
  await page.goto('/administracion/sitios');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('admin edits a parameter globally and by region; the history records it', async ({
  page,
}, info) => {
  desktopOnly(info.project.name);
  await signIn(page, USERS.admin);
  await page.goto('/administracion/parametros');
  await page
    .getByRole('row', { name: /Máximo de entregas por viaje/ })
    .getByRole('link', { name: /^Editar/ })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const global = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Guardar valor global' }) });
  await global.getByLabel('Valor').fill('0');
  await global.getByRole('button', { name: 'Guardar valor global' }).click();
  await expect(page.getByRole('main').getByRole('alert').first()).toContainText(
    'Debe ser al menos 1',
  );
  await global.getByLabel('Valor').fill('5');
  await global.getByRole('button', { name: 'Guardar valor global' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Guardamos los cambios.');

  const override = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Guardar excepción' }) });
  await selectByLabel(page, 'Aplica a', /Cortés/);
  await override.getByLabel('Valor').fill('3');
  await override.getByLabel('Notas').fill('Prueba E2E');
  await override.getByRole('button', { name: 'Guardar excepción' }).click();
  const overrideRow = page.getByRole('row', { name: /Cortés/ }).filter({ hasText: 'Prueba E2E' });
  await expect(overrideRow).toContainText('3');
  await expect(page.getByRole('table', { name: 'Historial de cambios' })).toContainText(
    'Región: nuevo valor 3',
  );

  // Clean up: back to the default value and no override.
  await overrideRow.getByRole('button', { name: /^Quitar/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Eliminamos el registro.');
  await global.getByLabel('Valor').fill('4');
  await global.getByRole('button', { name: 'Guardar valor global' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Guardamos los cambios.');
});

test('manager reads parameters but cannot change them', async ({ page }) => {
  await signIn(page, USERS.manager);
  await page.goto('/administracion/parametros/planning.cutoff_time');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar valor global' })).toHaveCount(0);
  await page.goto('/administracion/usuarios');
  await expect(page).toHaveURL(/\/inicio\?aviso=sin-permiso$/);
});

test('admin invites a user, edits roles and blocks access', async ({ page }, info) => {
  desktopOnly(info.project.name);
  test.skip(process.env.E2E_FUNCTIONS === '0', 'Sin Edge Functions locales');
  const email = `invitado-${uid().toLowerCase()}@prueba.local`;
  await signIn(page, USERS.admin);
  await page.goto('/administracion/usuarios/invitar');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Nombre completo').fill('Invitado E2E');
  await page.getByLabel('Consulta de empresa').check();
  await page.getByRole('button', { name: 'Enviar invitación' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Elige la empresa del usuario',
  );

  await selectByLabel(page, 'Empresa', 'Odessa');
  await page.getByRole('button', { name: 'Enviar invitación' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Enviamos la invitación.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Invitado E2E');

  await page.getByLabel('Planificador').check();
  await page.getByRole('button', { name: 'Guardar roles' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Guardamos los cambios.');
  await expect(page.getByLabel('Planificador')).toBeChecked();

  await page.getByRole('button', { name: 'Desactivar acceso' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Desactivamos el acceso.');
  await page.goto('/administracion/usuarios');
  const row = page.getByRole('row', { name: new RegExp(email.replace('.', '\\.')) });
  await expect(row).toContainText('Desactivado');
  await expect(row).toContainText('Consulta de empresa');
});

test('the list filters on every keystroke, in the browser, ignoring accents and word order', async ({
  page,
}) => {
  await signIn(page, USERS.planner);
  await page.goto('/administracion/sitios');
  const main = page.getByRole('main');
  const rows = main.locator('tbody tr');
  const box = page.getByRole('searchbox', { name: 'Buscar' });
  await expect(rows).not.toHaveCount(0);

  // Filtering never goes back to the server for the list itself (link prefetches aside).
  const listRequests: string[] = [];
  page.on('request', (request) => {
    const isPrefetch = request.headers()['next-router-prefetch'] !== undefined;
    if (!isPrefetch && new URL(request.url()).pathname === '/administracion/sitios') {
      listRequests.push(request.url());
    }
  });

  await box.pressSequentially('fabr', { delay: 40 });
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('ODS-CHO');
  await box.pressSequentially('ica', { delay: 40 });
  await expect(rows).toHaveCount(1);
  await expect(box).toBeFocused();
  await expect(page).toHaveURL(/\?q=fabrica$/);

  await box.fill('choloma ODESSA');
  await expect(rows).toHaveCount(1);
  await box.fill('zzz-no-existe');
  await expect(main).toContainText('Sin resultados para esa búsqueda');
  await box.fill('');
  await expect(rows).not.toHaveCount(1);
  await expect(page).toHaveURL(/\/administracion\/sitios$/);
  expect(listRequests).toEqual([]);

  // Searches every visible column (the base site is not a search column) and keeps the
  // filter in the address, so reloading or coming back shows the same rows.
  await page.goto('/administracion/camiones');
  const truckRows = page.getByRole('main').locator('tbody tr');
  const truckBox = page.getByRole('searchbox', { name: 'Buscar' });
  await truckBox.pressSequentially('prueba-02', { delay: 40 });
  await expect(truckRows).toHaveCount(3);
  await truckBox.fill('cnv-sps prueba-02');
  await expect(truckRows).toHaveCount(2);
  await expect(page).toHaveURL(/\?q=cnv-sps\+prueba-02$/);
  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('cnv-sps prueba-02');
  await expect(truckRows).toHaveCount(2);
  await truckRows.first().getByRole('link').first().click();
  await expect(page).toHaveURL(/\/administracion\/camiones\/[0-9a-f-]{36}$/);
  await page.goBack();
  await expect(page.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('cnv-sps prueba-02');
  await expect(truckRows).toHaveCount(2);
});
