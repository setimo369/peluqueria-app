-- =====================================================================
-- 01_schema.sql
-- App de reservas para peluquería / barbería / salón de belleza
-- Ejecutar en Supabase > SQL Editor, en un proyecto nuevo, una sola vez.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- TIPOS
-- ---------------------------------------------------------------------
do $$ begin
  create type public.appointment_status as enum
    ('pending', 'confirmed', 'completed', 'cancelled', 'no_show');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- TABLAS
-- ---------------------------------------------------------------------

-- Administradores del panel (se agregan manualmente, ver 02_seed_demo.sql)
create table public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Configuración del negocio (una sola fila, id = 1)
create table public.business_settings (
  id                    int primary key default 1 check (id = 1),
  business_name         text not null default 'Mi Negocio',
  timezone              text not null default 'America/La_Paz',
  currency_symbol       text not null default 'Bs',
  multi_staff           boolean not null default false,  -- true = el cliente elige profesional
  slot_interval_min     int not null default 30 check (slot_interval_min in (5, 10, 15, 20, 30, 60)),
  min_notice_hours      int not null default 2  check (min_notice_hours >= 0),
  max_advance_days      int not null default 60 check (max_advance_days > 0),
  cancel_limit_hours    int not null default 4  check (cancel_limit_hours >= 0),
  auto_confirm          boolean not null default true,   -- false = el admin confirma cada reserva
  reminder_hours_before int not null default 24,
  max_active_per_client int not null default 3,          -- anti-abuso por teléfono
  whatsapp              text,                            -- solo dígitos con código de país
  address               text,
  maps_url              text,
  latitude              numeric,
  longitude             numeric,
  updated_at            timestamptz not null default now()
);

-- Profesionales (siempre existe al menos uno; con multi_staff = false se oculta en la app)
create table public.staff (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  bio        text,
  photo_url  text,
  active     boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Catálogo de servicios
create table public.services (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  category     text,
  price        numeric(10, 2) not null check (price >= 0),
  duration_min int not null check (duration_min > 0),
  photo_url    text,
  active       boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Qué servicios realiza cada profesional
create table public.staff_services (
  staff_id   uuid not null references public.staff (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  primary key (staff_id, service_id)
);

-- Horario de atención semanal por profesional (varias franjas por día permitidas,
-- por ejemplo 09:00-13:00 y 15:00-19:00). weekday: 0 = domingo ... 6 = sábado
create table public.business_hours (
  id         uuid primary key default gen_random_uuid(),
  staff_id   uuid not null references public.staff (id) on delete cascade,
  weekday    int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time   time not null,
  check (end_time > start_time)
);

-- Bloqueos de horario (feriados, vacaciones, descansos). staff_id nulo = todo el negocio
create table public.blocked_slots (
  id         uuid primary key default gen_random_uuid(),
  staff_id   uuid references public.staff (id) on delete cascade,
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  reason     text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- Clientes (se identifican por teléfono, sin crear cuenta)
create table public.clients (
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null,
  phone      text not null unique,
  email      text,
  notes      text,
  created_at timestamptz not null default now()
);

-- Citas
create table public.appointments (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null references public.clients (id) on delete restrict,
  staff_id         uuid not null references public.staff (id) on delete restrict,
  service_id       uuid not null references public.services (id) on delete restrict,
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,
  status           public.appointment_status not null default 'confirmed',
  price            numeric(10, 2) not null,          -- precio al momento de reservar
  notes            text,
  manage_token     uuid not null unique default gen_random_uuid(),  -- enlace para cancelar/cambiar
  reminder_sent_at timestamptz,
  cancelled_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Imposible reservar dos citas activas que se solapen con el mismo profesional
  constraint appointments_no_overlap
    exclude using gist (
      staff_id with =,
      tstzrange(starts_at, ends_at, '[)') with &&
    ) where (status in ('pending', 'confirmed'))
);

create index appointments_starts_at_idx on public.appointments (starts_at);
create index appointments_client_idx    on public.appointments (client_id);
create index appointments_status_idx    on public.appointments (status, starts_at);
create index blocked_slots_starts_idx   on public.blocked_slots (starts_at);
create index business_hours_staff_idx   on public.business_hours (staff_id, weekday);

insert into public.business_settings (id) values (1);

-- ---------------------------------------------------------------------
-- TRIGGERS
-- ---------------------------------------------------------------------
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger business_settings_updated before update on public.business_settings
  for each row execute function public.tg_set_updated_at();
create trigger staff_updated before update on public.staff
  for each row execute function public.tg_set_updated_at();
create trigger services_updated before update on public.services
  for each row execute function public.tg_set_updated_at();
create trigger appointments_updated before update on public.appointments
  for each row execute function public.tg_set_updated_at();

-- Completa fin de cita y precio automáticamente (útil al crear citas desde el panel)
create or replace function public.tg_appointment_defaults()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_dur   int;
  v_price numeric;
begin
  if new.ends_at is null or new.price is null then
    select duration_min, price into v_dur, v_price
    from public.services where id = new.service_id;
    if new.ends_at is null then
      new.ends_at := new.starts_at + make_interval(mins => v_dur);
    end if;
    if new.price is null then
      new.price := v_price;
    end if;
  end if;
  return new;
end $$;

create trigger appointments_defaults before insert on public.appointments
  for each row execute function public.tg_appointment_defaults();

-- ---------------------------------------------------------------------
-- FUNCIÓN AUXILIAR DE SEGURIDAD
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- FUNCIONES PÚBLICAS (las usa la app del cliente vía supabase.rpc)
-- Errores devueltos como código en el mensaje:
--   SLOT_NOT_AVAILABLE, APPOINTMENT_NOT_FOUND, APPOINTMENT_NOT_ACTIVE,
--   CHANGE_WINDOW_PASSED, TOO_MANY_ACTIVE_BOOKINGS, INVALID_NAME,
--   INVALID_PHONE, SERVICE_NOT_FOUND
-- ---------------------------------------------------------------------

-- Horarios disponibles de un servicio en una fecha (hora local del negocio)
create or replace function public.get_available_slots(
  p_service_id          uuid,
  p_date                date,
  p_staff_id            uuid default null,
  p_exclude_appointment uuid default null   -- para reprogramar sin chocar con la propia cita
)
returns table (staff_id uuid, slot_start timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_tz       text;
  v_interval int;
  v_notice   int;
  v_max_days int;
  v_duration int;
  v_today    date;
  v_weekday  int;
begin
  select bs.timezone, bs.slot_interval_min, bs.min_notice_hours, bs.max_advance_days
    into v_tz, v_interval, v_notice, v_max_days
  from public.business_settings bs where bs.id = 1;

  select sv.duration_min into v_duration
  from public.services sv where sv.id = p_service_id and sv.active;

  if v_duration is null then
    return;
  end if;

  v_today := (now() at time zone v_tz)::date;
  if p_date < v_today or p_date > v_today + v_max_days then
    return;
  end if;

  v_weekday := extract(dow from p_date)::int;

  return query
  with candidate as (
    select s.id as sid, g.t as starts
    from public.staff s
    join public.staff_services ss
      on ss.staff_id = s.id and ss.service_id = p_service_id
    join public.business_hours bh
      on bh.staff_id = s.id and bh.weekday = v_weekday
    cross join lateral generate_series(
      (p_date + bh.start_time) at time zone v_tz,
      ((p_date + bh.end_time) at time zone v_tz) - make_interval(mins => v_duration),
      make_interval(mins => v_interval)
    ) as g(t)
    where s.active
      and (p_staff_id is null or s.id = p_staff_id)
  )
  select c.sid, c.starts
  from candidate c
  where c.starts >= now() + make_interval(hours => v_notice)
    and not exists (
      select 1 from public.appointments a
      where a.staff_id = c.sid
        and a.status in ('pending', 'confirmed')
        and (p_exclude_appointment is null or a.id <> p_exclude_appointment)
        and tstzrange(a.starts_at, a.ends_at, '[)')
            && tstzrange(c.starts, c.starts + make_interval(mins => v_duration), '[)')
    )
    and not exists (
      select 1 from public.blocked_slots b
      where (b.staff_id is null or b.staff_id = c.sid)
        and tstzrange(b.starts_at, b.ends_at, '[)')
            && tstzrange(c.starts, c.starts + make_interval(mins => v_duration), '[)')
    )
  order by c.starts, c.sid;
end $$;

-- Reservar una cita (crea o reutiliza al cliente por teléfono)
create or replace function public.book_appointment(
  p_service_id uuid,
  p_starts_at  timestamptz,
  p_full_name  text,
  p_phone      text,
  p_email      text default null,
  p_notes      text default null,
  p_staff_id   uuid default null
)
returns table (
  appointment_id uuid,
  manage_token   uuid,
  staff_id       uuid,
  starts_at      timestamptz,
  ends_at        timestamptz
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_tz      text;
  v_auto    boolean;
  v_max_act int;
  v_dur     int;
  v_price   numeric;
  v_phone   text;
  v_staff   uuid;
  v_client  uuid;
  v_active  int;
  v_id      uuid;
  v_token   uuid;
begin
  if p_full_name is null or length(trim(p_full_name)) < 2 then
    raise exception 'INVALID_NAME';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if length(v_phone) < 7 or length(v_phone) > 15 then
    raise exception 'INVALID_PHONE';
  end if;

  select bs.timezone, bs.auto_confirm, bs.max_active_per_client
    into v_tz, v_auto, v_max_act
  from public.business_settings bs where bs.id = 1;

  select sv.duration_min, sv.price into v_dur, v_price
  from public.services sv where sv.id = p_service_id and sv.active;
  if v_dur is null then
    raise exception 'SERVICE_NOT_FOUND';
  end if;

  select count(*) into v_active
  from public.appointments a
  join public.clients c on c.id = a.client_id
  where c.phone = v_phone
    and a.status in ('pending', 'confirmed')
    and a.starts_at > now();
  if v_active >= v_max_act then
    raise exception 'TOO_MANY_ACTIVE_BOOKINGS';
  end if;

  -- Verifica que la hora siga libre; sin profesional elegido, reparte al azar
  select s.staff_id into v_staff
  from public.get_available_slots(
         p_service_id, (p_starts_at at time zone v_tz)::date, p_staff_id
       ) s
  where s.slot_start = p_starts_at
  order by random()
  limit 1;
  if v_staff is null then
    raise exception 'SLOT_NOT_AVAILABLE';
  end if;

  insert into public.clients (full_name, phone, email)
  values (trim(p_full_name), v_phone, nullif(trim(coalesce(p_email, '')), ''))
  on conflict (phone) do update
    set email = coalesce(public.clients.email, excluded.email)
  returning id into v_client;

  begin
    insert into public.appointments
      (client_id, staff_id, service_id, starts_at, ends_at, status, price, notes)
    values
      (v_client, v_staff, p_service_id, p_starts_at,
       p_starts_at + make_interval(mins => v_dur),
       case when v_auto then 'confirmed' else 'pending' end::public.appointment_status,
       v_price, nullif(trim(coalesce(p_notes, '')), ''))
    returning id, manage_token into v_id, v_token;
  exception when exclusion_violation then
    raise exception 'SLOT_NOT_AVAILABLE';
  end;

  return query
    select v_id, v_token, v_staff, p_starts_at,
           p_starts_at + make_interval(mins => v_dur);
end $$;

-- Consultar una cita con su enlace privado
create or replace function public.get_appointment_by_token(p_token uuid)
returns table (
  appointment_id uuid,
  status         public.appointment_status,
  starts_at      timestamptz,
  ends_at        timestamptz,
  service_id     uuid,
  service_name   text,
  price          numeric,
  staff_id       uuid,
  staff_name     text,
  client_name    text,
  can_modify     boolean
)
language sql stable security definer set search_path = public as $$
  select a.id, a.status, a.starts_at, a.ends_at,
         a.service_id, sv.name, a.price,
         a.staff_id, st.name, c.full_name,
         (a.status in ('pending', 'confirmed')
          and now() <= a.starts_at - make_interval(hours => bs.cancel_limit_hours))
  from public.appointments a
  join public.services sv on sv.id = a.service_id
  join public.staff st    on st.id = a.staff_id
  join public.clients c   on c.id = a.client_id
  cross join public.business_settings bs
  where a.manage_token = p_token and bs.id = 1;
$$;

-- Cancelar con el enlace privado (respeta el límite de horas)
create or replace function public.cancel_appointment_by_token(p_token uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_app   public.appointments%rowtype;
  v_limit int;
begin
  select bs.cancel_limit_hours into v_limit
  from public.business_settings bs where bs.id = 1;

  select * into v_app from public.appointments
  where manage_token = p_token for update;

  if not found then
    raise exception 'APPOINTMENT_NOT_FOUND';
  end if;
  if v_app.status not in ('pending', 'confirmed') then
    raise exception 'APPOINTMENT_NOT_ACTIVE';
  end if;
  if now() > v_app.starts_at - make_interval(hours => v_limit) then
    raise exception 'CHANGE_WINDOW_PASSED';
  end if;

  update public.appointments
     set status = 'cancelled', cancelled_at = now()
   where id = v_app.id;
  return true;
end $$;

-- Cambiar fecha/hora con el enlace privado (respeta el límite de horas)
create or replace function public.reschedule_appointment_by_token(
  p_token         uuid,
  p_new_starts_at timestamptz,
  p_staff_id      uuid default null
)
returns table (
  appointment_id uuid,
  staff_id       uuid,
  starts_at      timestamptz,
  ends_at        timestamptz
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_app   public.appointments%rowtype;
  v_tz    text;
  v_limit int;
  v_auto  boolean;
  v_staff uuid;
  v_dur   interval;
begin
  select bs.timezone, bs.cancel_limit_hours, bs.auto_confirm
    into v_tz, v_limit, v_auto
  from public.business_settings bs where bs.id = 1;

  select * into v_app from public.appointments
  where manage_token = p_token for update;

  if not found then
    raise exception 'APPOINTMENT_NOT_FOUND';
  end if;
  if v_app.status not in ('pending', 'confirmed') then
    raise exception 'APPOINTMENT_NOT_ACTIVE';
  end if;
  if now() > v_app.starts_at - make_interval(hours => v_limit) then
    raise exception 'CHANGE_WINDOW_PASSED';
  end if;

  v_dur := v_app.ends_at - v_app.starts_at;

  -- Prefiere mantener al mismo profesional si está libre
  select s.staff_id into v_staff
  from public.get_available_slots(
         v_app.service_id, (p_new_starts_at at time zone v_tz)::date,
         p_staff_id, v_app.id
       ) s
  where s.slot_start = p_new_starts_at
  order by (s.staff_id = v_app.staff_id) desc, random()
  limit 1;
  if v_staff is null then
    raise exception 'SLOT_NOT_AVAILABLE';
  end if;

  begin
    update public.appointments
       set staff_id = v_staff,
           starts_at = p_new_starts_at,
           ends_at = p_new_starts_at + v_dur,
           status = case when v_auto then 'confirmed' else 'pending' end::public.appointment_status,
           reminder_sent_at = null
     where id = v_app.id;
  exception when exclusion_violation then
    raise exception 'SLOT_NOT_AVAILABLE';
  end;

  return query
    select v_app.id, v_staff, p_new_starts_at, p_new_starts_at + v_dur;
end $$;

-- Permisos de ejecución
revoke all on function public.is_admin() from public, anon, authenticated;
revoke all on function public.get_available_slots(uuid, date, uuid, uuid) from public, anon, authenticated;
revoke all on function public.book_appointment(uuid, timestamptz, text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.get_appointment_by_token(uuid) from public, anon, authenticated;
revoke all on function public.cancel_appointment_by_token(uuid) from public, anon, authenticated;
revoke all on function public.reschedule_appointment_by_token(uuid, timestamptz, uuid) from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_available_slots(uuid, date, uuid, uuid) to anon, authenticated;
grant execute on function public.book_appointment(uuid, timestamptz, text, text, text, text, uuid) to anon, authenticated;
grant execute on function public.get_appointment_by_token(uuid) to anon, authenticated;
grant execute on function public.cancel_appointment_by_token(uuid) to anon, authenticated;
grant execute on function public.reschedule_appointment_by_token(uuid, timestamptz, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- SEGURIDAD (RLS)
-- Público: solo lee catálogo, profesionales, horarios y datos del negocio.
-- Admin: todo. Clientes y citas son privados (solo vía funciones o admin).
-- ---------------------------------------------------------------------
alter table public.admin_users       enable row level security;
alter table public.business_settings enable row level security;
alter table public.staff             enable row level security;
alter table public.services          enable row level security;
alter table public.staff_services    enable row level security;
alter table public.business_hours    enable row level security;
alter table public.blocked_slots     enable row level security;
alter table public.clients           enable row level security;
alter table public.appointments      enable row level security;

revoke all on public.admin_users, public.blocked_slots, public.clients, public.appointments from anon;

create policy admin_users_self_read on public.admin_users
  for select to authenticated using (user_id = auth.uid());

create policy settings_public_read on public.business_settings
  for select to anon, authenticated using (true);
create policy settings_admin_write on public.business_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy staff_public_read on public.staff
  for select to anon, authenticated using (active or public.is_admin());
create policy staff_admin_write on public.staff
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy services_public_read on public.services
  for select to anon, authenticated using (active or public.is_admin());
create policy services_admin_write on public.services
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy staff_services_public_read on public.staff_services
  for select to anon, authenticated using (true);
create policy staff_services_admin_write on public.staff_services
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy hours_public_read on public.business_hours
  for select to anon, authenticated using (true);
create policy hours_admin_write on public.business_hours
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy blocked_admin_all on public.blocked_slots
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy clients_admin_all on public.clients
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy appointments_admin_all on public.appointments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- ALMACENAMIENTO DE FOTOS (servicios y profesionales)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

create policy media_public_read on storage.objects
  for select using (bucket_id = 'media');
create policy media_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
create policy media_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_admin());
create policy media_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_admin());

-- ---------------------------------------------------------------------
-- TIEMPO REAL: el panel recibe las reservas nuevas al instante
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.appointments;
