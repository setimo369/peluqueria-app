-- =====================================================================
-- 02_seed_demo.sql
-- Datos de ejemplo. Ejecutar DESPUÉS de 01_schema.sql, una sola vez.
-- En un negocio real, cambia estos datos por los del cliente
-- (o bórralos y cárgalos desde el panel administrativo).
-- =====================================================================

-- Configuración del negocio
update public.business_settings set
  business_name         = 'Barbería Demo',
  timezone              = 'America/La_Paz',
  currency_symbol       = 'Bs',
  multi_staff           = false,            -- cambia a true si hay varios profesionales
  slot_interval_min     = 30,
  min_notice_hours      = 2,
  max_advance_days      = 60,
  cancel_limit_hours    = 4,
  auto_confirm          = true,
  reminder_hours_before = 24,
  whatsapp              = '59170000000',    -- código de país + número, sin + ni espacios
  address               = 'Av. Principal #123, Santa Cruz de la Sierra',
  maps_url              = 'https://maps.google.com/?q=-17.7833,-63.1821',
  latitude              = -17.7833,
  longitude             = -63.1821
where id = 1;

-- Profesional principal (agrega más filas si hay equipo)
insert into public.staff (name, bio, sort_order) values
  ('Profesional principal', 'Atención personalizada', 1);
-- insert into public.staff (name, bio, sort_order) values ('Segundo barbero', null, 2);

-- Servicios de ejemplo
insert into public.services (name, description, category, price, duration_min, sort_order) values
  ('Corte de cabello', 'Corte clásico o moderno a tu estilo', 'Cabello', 40, 30, 1),
  ('Corte + barba',    'Corte de cabello y perfilado de barba', 'Combos',  70, 60, 2),
  ('Barba',            'Perfilado y arreglo de barba',          'Barba',   30, 30, 3),
  ('Tinte',            'Coloración completa',                   'Color',  150, 90, 4);

-- Todos los profesionales realizan todos los servicios (ajústalo desde el panel)
insert into public.staff_services (staff_id, service_id)
select st.id, sv.id from public.staff st cross join public.services sv;

-- Horario: lunes a sábado, 09:00-13:00 y 15:00-19:00 (domingo cerrado)
insert into public.business_hours (staff_id, weekday, start_time, end_time)
select st.id, d, h.open_t, h.close_t
from public.staff st
cross join generate_series(1, 6) as d
cross join (values ('09:00'::time, '13:00'::time), ('15:00'::time, '19:00'::time))
  as h(open_t, close_t);

-- =====================================================================
-- PRIMER ADMINISTRADOR
-- 1) En Supabase > Authentication > Users > "Add user", crea el usuario
--    del dueño (correo y contraseña, marca "Auto Confirm User").
-- 2) Descomenta, cambia el correo y ejecuta:
-- =====================================================================
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'dueno@ejemplo.com';

-- =====================================================================
-- PRUEBA RÁPIDA (horarios disponibles de mañana para el primer servicio)
-- =====================================================================
-- select * from public.get_available_slots(
--   (select id from public.services order by sort_order limit 1),
--   current_date + 1
-- );
