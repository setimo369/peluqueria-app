-- ============================================================================
-- SETII: Plan de uso por negocio (mensual, semestral, anual)
-- Ejecutar en Supabase -> SQL Editor
-- ============================================================================

alter table public.businesses
add column if not exists plan text not null default 'mensual';

alter table public.businesses
drop constraint if exists businesses_plan_check;

alter table public.businesses
add constraint businesses_plan_check check (plan in ('mensual', 'semestral', 'anual'));
