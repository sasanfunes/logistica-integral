-- =============================================================================
-- DEV/TEST SEED ONLY — never applied to production.
-- Synthetic data for Cortés and El Progreso (Honduras). Coordinates and polygons are
-- APPROXIMATE and marked as test data ("dato de prueba"). Real fiscal data is unknown.
-- Fixed UUIDs (prefix 00000000-0000-4000-8000-) make local demos reproducible.
-- =============================================================================

insert into public.countries
  (id, iso_code, name, currency_code, time_zone, default_tax_rate_pct, is_active)
values
  ('00000000-0000-4000-8000-000000000001', 'HN', 'Honduras', 'HNL', 'America/Tegucigalpa', 15.00, true);

insert into public.regions (id, country_id, code, name, boundary, notes)
values
  (
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000001',
    'CEP',
    'Cortés – El Progreso',
    extensions.st_geogfromtext(
      'MULTIPOLYGON(((-88.40 15.95, -87.55 15.95, -87.55 15.20, -87.80 14.85, -88.10 14.85, -88.40 15.30, -88.40 15.95)))'
    ),
    'Polígono aproximado que cubre el departamento de Cortés y El Progreso (Yoro) — dato de prueba.'
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    '00000000-0000-4000-8000-000000000001',
    'RTN',
    'Roatán',
    extensions.st_geogfromtext(
      'MULTIPOLYGON(((-86.62 16.25, -86.25 16.25, -86.25 16.48, -86.62 16.48, -86.62 16.25)))'
    ),
    'Polígono aproximado de la isla de Roatán; región separada, nunca se consolida con tierra firme — dato de prueba.'
  );

insert into public.organizations (id, type, country_id, legal_name, trade_name, notes)
values
  (
    '00000000-0000-4000-8000-000000000201', 'operator', '00000000-0000-4000-8000-000000000001',
    'Logística Integral', 'Logística Integral',
    'Operador de transporte del grupo. Datos fiscales pendientes — dato de prueba.'
  ),
  (
    '00000000-0000-4000-8000-000000000202', 'group_company', '00000000-0000-4000-8000-000000000001',
    'Odessa', 'Odessa',
    'Fábrica de morteros y adhesivos (Choloma). Datos fiscales pendientes — dato de prueba.'
  ),
  (
    '00000000-0000-4000-8000-000000000203', 'group_company', '00000000-0000-4000-8000-000000000001',
    'Global Trade', 'Construnova',
    'Materiales de construcción (sucursal San Pedro Sula). Datos fiscales pendientes — dato de prueba.'
  );
