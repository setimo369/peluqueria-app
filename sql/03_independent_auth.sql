-- ============================================================================
-- SETII: Independencia total de correos y contraseñas por negocio
-- Ejecutar en Supabase -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Asegurar que admin_reset_owner_credentials NUNCA toque al SuperAdmin
--    ni afecte a otros negocios.
create or replace function public.admin_reset_owner_credentials(
  p_business_id uuid,
  p_new_password text default null,
  p_new_email text default null
)
returns text
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_caller_is_super boolean;
  v_target_user_id uuid;
  v_current_email text;
  v_clean_email text;
  v_clean_pass text;
begin
  -- Verificar que quien llama es SuperAdmin
  select is_super_admin into v_caller_is_super
  from public.admin_users
  where user_id = auth.uid();

  if coalesce(v_caller_is_super, false) = false then
    raise exception 'Acceso denegado: solo el SuperAdmin puede usar esta función.';
  end if;

  -- Buscar el usuario dueño EXCLUSIVO de este negocio (nunca un super_admin)
  select au.user_id, u.email
  into v_target_user_id, v_current_email
  from public.admin_users au
  join auth.users u on u.id = au.user_id
  where au.business_id = p_business_id
    and coalesce(au.is_super_admin, false) = false
  limit 1;

  v_clean_email := nullif(lower(trim(p_new_email)), '');
  v_clean_pass  := nullif(trim(p_new_password), '');

  if v_clean_pass is not null and length(v_clean_pass) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres.';
  end if;

  -- Si el negocio aún no tiene un usuario independiente, crearlo ahora
  if v_target_user_id is null then
    if v_clean_email is null or v_clean_pass is null then
      raise exception 'Este negocio no tiene usuario propio aún. Ingresa correo y contraseña (mín. 8 caracteres) para crearlo.';
    end if;

    if exists (select 1 from auth.users where lower(email) = v_clean_email) then
      raise exception 'El correo % ya está registrado en otro usuario.', v_clean_email;
    end if;

    v_target_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token,
      email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_target_user_id,
      'authenticated',
      'authenticated',
      v_clean_email,
      crypt(v_clean_pass, gen_salt('bf', 10)),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      now(), now(), '', '',
      '', ''
    );

    insert into auth.identities (
      id, user_id, identity_data, provider, provider_id,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(),
      v_target_user_id,
      jsonb_build_object('sub', v_target_user_id::text, 'email', v_clean_email),
      'email',
      v_target_user_id::text,
      now(), now(), now()
    );

    insert into public.admin_users (user_id, business_id, is_super_admin)
    values (v_target_user_id, p_business_id, false)
    on conflict (user_id) do update
      set business_id = excluded.business_id,
          is_super_admin = false;

    return v_clean_email;
  end if;

  -- Si ya existe un usuario independiente, actualizar SOLO ese user_id
  if v_clean_email is not null and v_clean_email <> lower(v_current_email) then
    if exists (select 1 from auth.users where lower(email) = v_clean_email and id <> v_target_user_id) then
      raise exception 'El correo % ya pertenece a otro usuario.', v_clean_email;
    end if;

    update auth.users
    set email = v_clean_email,
        email_confirmed_at = now(),
        updated_at = now()
    where id = v_target_user_id;

    update auth.identities
    set identity_data = jsonb_build_object('sub', v_target_user_id::text, 'email', v_clean_email),
        updated_at = now()
    where user_id = v_target_user_id and provider = 'email';

    v_current_email := v_clean_email;
  end if;

  if v_clean_pass is not null then
    update auth.users
    set encrypted_password = crypt(v_clean_pass, gen_salt('bf', 10)),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        email_change = coalesce(email_change, ''),
        email_change_token_new = coalesce(email_change_token_new, ''),
        updated_at = now()
    where id = v_target_user_id;
  end if;

  return v_current_email;
end;
$$;
