-- =============================================================================
-- DEV/TEST SEED ONLY — never applied to production.
-- Synthetic data for Cortés and El Progreso (Honduras). Coordinates and polygons are
-- APPROXIMATE and marked as test data ("dato de prueba"). Real fiscal data is unknown.
-- Fixed UUIDs (prefix 00000000-0000-4000-8000-) make local demos reproducible.
-- =============================================================================

-- Honduras (id ...0001), its departments and municipalities come from the migrations
-- (20261202200016_geographic_divisions): they are real reference data, not test data.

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

-- -----------------------------------------------------------------------------
-- H1 catalogs (synthetic, from the H0b scenario) — DATOS DE PRUEBA
-- -----------------------------------------------------------------------------

insert into public.sites (id, organization_id, kind, code, name, point, has_forklift, loading_start, loading_end, is_active, notes)
values
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000202', 'factory', 'ODS-CHO', 'Fábrica Odessa (Choloma)',
   extensions.st_geogfromtext('SRID=4326;POINT(-87.965 15.598)'), true, '07:00', '17:00', true, 'Ubicación aproximada — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000203', 'branch', 'CNV-SPS', 'Sucursal Construnova (San Pedro Sula)',
   extensions.st_geogfromtext('SRID=4326;POINT(-87.985 15.53)'), false, '07:00', '17:00', true, 'Ubicación aproximada — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000303', null, 'cedis', 'CEDIS-BAR', 'CEDIS Baracoa',
   extensions.st_geogfromtext('SRID=4326;POINT(-87.86 15.76)'), true, '07:00', '17:00', false, 'Aún no habilitado. Ubicación aproximada — dato de prueba.');

update public.sites s
   set municipality_id = m.id
  from (values ('ODS-CHO', 'HN-CR', 'Choloma'),
               ('CNV-SPS', 'HN-CR', 'San Pedro Sula'),
               ('CEDIS-BAR', 'HN-CR', 'Puerto Cortés')) as v(site_code, department_code, municipality)
  join public.departments d on d.code = v.department_code
  join public.municipalities m on m.department_id = d.id and m.name = v.municipality
 where s.code = v.site_code;

insert into public.vehicle_types (id, name, body_type, payload_kg, volume_m3, bed_length_m, bed_width_m, max_load_height_m,
                                  overall_length_m, width_m, height_m, gross_weight_kg, axle_count, notes)
values
  ('00000000-0000-4000-8000-000000000401', 'Plataforma 12 t', 'flatbed', 12000, 42.5, 8.5, 2.5, 2, 10.5, 2.6, 3.2, 21000, 3, 'Medidas sintéticas — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000402', 'Plataforma 10 t', 'flatbed', 10000, 35.8, 7.3, 2.45, 2, 9.3, 2.5, 3.1, 17000, 2, 'Medidas sintéticas — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000403', 'Plataforma 5 t', 'flatbed', 5000, 21.8, 5.5, 2.2, 1.8, 7.2, 2.3, 2.9, 8500, 2, 'Medidas sintéticas — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000404', 'Plataforma 2.5 t', 'flatbed', 2500, 13.8, 4.3, 2, 1.6, 6, 2.1, 2.6, 5000, 2, 'Medidas sintéticas — dato de prueba.');

insert into public.cost_profiles (id, name, vehicle_type_id, currency, fixed_per_day, per_km, overtime_per_hour, valid_from, notes)
values
  ('00000000-0000-4000-8000-000000000501', 'Plataforma 12 t (sintético)', '00000000-0000-4000-8000-000000000401', 'HNL', 2840, 20, 800, '2026-12-01', 'Costos sintéticos — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000502', 'Plataforma 10 t (sintético)', '00000000-0000-4000-8000-000000000402', 'HNL', 2640, 17, 800, '2026-12-01', 'Costos sintéticos — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000503', 'Plataforma 5 t (sintético)', '00000000-0000-4000-8000-000000000403', 'HNL', 1770, 12, 550, '2026-12-01', 'Costos sintéticos — dato de prueba.'),
  ('00000000-0000-4000-8000-000000000504', 'Plataforma 2.5 t (sintético)', '00000000-0000-4000-8000-000000000404', 'HNL', 1570, 9, 450, '2026-12-01', 'Costos sintéticos — dato de prueba.');

insert into public.vehicles (plate, vehicle_type_id, region_id, home_site_id, cost_profile_id, notes)
select v.plate, v.type_id::uuid, '00000000-0000-4000-8000-000000000101', v.site_id::uuid, v.cost_id::uuid, 'Camión sintético — dato de prueba.'
  from (values
    ('PRUEBA-12A', '00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000501'),
    ('PRUEBA-10A', '00000000-0000-4000-8000-000000000402', '00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000502'),
    ('PRUEBA-10B', '00000000-0000-4000-8000-000000000402', '00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000502'),
    ('PRUEBA-10C', '00000000-0000-4000-8000-000000000402', '00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000502'),
    ('PRUEBA-05A', '00000000-0000-4000-8000-000000000403', '00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000503'),
    ('PRUEBA-02A', '00000000-0000-4000-8000-000000000404', '00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000504'),
    ('PRUEBA-02B', '00000000-0000-4000-8000-000000000404', '00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000504'),
    ('PRUEBA-02C', '00000000-0000-4000-8000-000000000404', '00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000504')
  ) as v(plate, type_id, site_id, cost_id);

insert into public.product_categories (id, code, name)
values
  ('00000000-0000-4000-8000-000000000601', 'mortero', 'Morteros y repellos en saco'),
  ('00000000-0000-4000-8000-000000000602', 'adhesivo', 'Adhesivos en saco'),
  ('00000000-0000-4000-8000-000000000603', 'porcelanato', 'Porcelanato'),
  ('00000000-0000-4000-8000-000000000604', 'paneles', 'Paneles de yeso'),
  ('00000000-0000-4000-8000-000000000605', 'pvc', 'Láminas de PVC');

insert into public.category_compatibility (category_a_id, category_b_id, level, rule)
values ('00000000-0000-4000-8000-000000000601', '00000000-0000-4000-8000-000000000605', 'incompatible',
        'Las láminas de PVC no viajan junto con sacos de mortero (regla de prueba).');

insert into public.products (organization_id, external_sku, name, category_id, packaging_unit, unit_weight_kg, unit_volume_m3)
values
  ('00000000-0000-4000-8000-000000000202', 'ODS-MOR-50', 'Mortero de pega 50 kg', '00000000-0000-4000-8000-000000000601', 'saco', 50, 0.04),
  ('00000000-0000-4000-8000-000000000202', 'ODS-REP-25', 'Repello fino 25 kg', '00000000-0000-4000-8000-000000000601', 'saco', 25, 0.02),
  ('00000000-0000-4000-8000-000000000202', 'ODS-ADH-20', 'Adhesivo para porcelanato 20 kg', '00000000-0000-4000-8000-000000000602', 'saco', 20, 0.016),
  ('00000000-0000-4000-8000-000000000203', 'CNV-POR-60', 'Porcelanato 60×60 (caja 1.44 m²)', '00000000-0000-4000-8000-000000000603', 'caja', 32, 0.025),
  ('00000000-0000-4000-8000-000000000203', 'CNV-PAN-12', 'Panel de yeso 1.22×2.44 m', '00000000-0000-4000-8000-000000000604', 'unidad', 25, 0.038),
  ('00000000-0000-4000-8000-000000000203', 'CNV-PVC-59', 'Lámina de PVC 5.95 m', '00000000-0000-4000-8000-000000000605', 'unidad', 6, 0.02);

-- -----------------------------------------------------------------------------
-- LOCAL DEVELOPMENT USERS — only in the local stack (seed.sql never runs in the cloud).
-- Password for all: Prueba-Local-2026 (dato de prueba).
-- -----------------------------------------------------------------------------

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-4000-8000-000000000701'::uuid, 'admin@prueba.local', 'Administración (prueba)', '{admin}'::public.app_role[], null::uuid),
      ('00000000-0000-4000-8000-000000000702'::uuid, 'gerente@prueba.local', 'Gerente de logística (prueba)', '{logistics_manager}'::public.app_role[], null::uuid),
      ('00000000-0000-4000-8000-000000000703'::uuid, 'planificador@prueba.local', 'Planificación (prueba)', '{planner}'::public.app_role[], null::uuid),
      ('00000000-0000-4000-8000-000000000704'::uuid, 'odessa@prueba.local', 'Usuario Odessa (prueba)', '{company_viewer}'::public.app_role[], '00000000-0000-4000-8000-000000000202'::uuid),
      ('00000000-0000-4000-8000-000000000705'::uuid, 'chofer@prueba.local', 'Chofer (prueba)', '{driver}'::public.app_role[], null::uuid),
      -- E2E password-recovery flow changes this user's password on every run.
      ('00000000-0000-4000-8000-000000000706'::uuid, 'recuperar@prueba.local', 'Recuperación (prueba)', '{planner}'::public.app_role[], null::uuid)
    ) as t(id, email, full_name, roles, org)
  loop
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values (u.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u.email,
            extensions.crypt('Prueba-Local-2026', extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name), now(), now(),
            '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text, 'email',
            jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now());
    update public.profiles
       set organization_id = coalesce(u.org, '00000000-0000-4000-8000-000000000201')
     where id = u.id;
    insert into public.user_roles (user_id, role, organization_id)
    select u.id, r, case when r in ('company_viewer', 'api_client') then u.org end from unnest(u.roles) as r;
  end loop;
end
$$;
