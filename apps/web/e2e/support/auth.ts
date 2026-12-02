import { expect, test, type Page } from '@playwright/test';

/** Synthetic local users from supabase/seed.sql (dato de prueba). */
export const TEST_PASSWORD = 'Prueba-Local-2026';
export const USERS = {
  admin: 'admin@prueba.local',
  manager: 'gerente@prueba.local',
  planner: 'planificador@prueba.local',
  odessa: 'odessa@prueba.local',
  driver: 'chofer@prueba.local',
  recovery: 'recuperar@prueba.local',
} as const;

export const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

/** Tests that need the local Supabase stack (CI sets E2E_SUPABASE=1). */
export function requireSupabase(): void {
  test.skip(process.env.E2E_SUPABASE !== '1', 'Requiere Supabase local (E2E_SUPABASE=1).');
}

export async function signIn(page: Page, email: string, password = TEST_PASSWORD): Promise<void> {
  await page.goto('/acceso');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/inicio/);
}
