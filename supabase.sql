-- Cuaderno Abierto · tabla y reglas de acceso en Supabase
-- Péguelo en Supabase › SQL Editor › New query y toque "Run".
-- Cada docente tiene una fila con su cuaderno; nadie puede leer ni cambiar la de otra persona.

create table if not exists public.cuadernos (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.cuadernos enable row level security;

-- Permiso de la API solo para usuarios con sesión iniciada (las reglas de abajo limitan cada uno a su fila)
revoke all on public.cuadernos from anon;
grant select, insert, update, delete on public.cuadernos to authenticated;

-- ===== Registro con aprobación del administrador =====
-- Cada cuenta nueva queda "pendiente". Solo con estado "aprobado" se puede usar el cuaderno.
create table if not exists public.perfiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  nombre       text,
  correo       text,
  estado       text not null default 'pendiente' check (estado in ('pendiente','aprobado','rechazado')),
  creado       timestamptz not null default now(),
  revisado     timestamptz,
  revisado_por uuid
);
alter table public.perfiles enable row level security;

create table if not exists public.administradores (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.administradores enable row level security;  -- sin políticas: nadie la lee desde la web

revoke all on public.perfiles from anon, authenticated;
revoke all on public.administradores from anon, authenticated;
grant select on public.perfiles to authenticated;

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.administradores a where a.user_id = (select auth.uid())) $$;

create or replace function public.esta_aprobado() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.perfiles p where p.user_id = (select auth.uid()) and p.estado = 'aprobado') $$;

create policy "ver mi perfil o todos si soy administrador" on public.perfiles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.es_admin()));

create or replace function public.nuevo_perfil() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.perfiles (user_id, nombre, correo, estado)
  values (new.id, new.raw_user_meta_data->>'nombre', new.email, 'pendiente')
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.nuevo_perfil();

-- Solo un administrador aprueba o rechaza, y nunca su propia cuenta
create or replace function public.revisar_usuario(p_user uuid, p_estado text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  if p_estado not in ('pendiente','aprobado','rechazado') then raise exception 'Estado no válido'; end if;
  if p_user = (select auth.uid()) then raise exception 'No puede cambiar el estado de su propia cuenta'; end if;
  update public.perfiles set estado = p_estado, revisado = now(), revisado_por = (select auth.uid()) where user_id = p_user;
end $$;

revoke all on function public.es_admin() from public, anon;
revoke all on function public.esta_aprobado() from public, anon;
revoke all on function public.revisar_usuario(uuid, text) from public, anon;
revoke all on function public.nuevo_perfil() from public, anon, authenticated;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.esta_aprobado() to authenticated;
grant execute on function public.revisar_usuario(uuid, text) to authenticated;

-- Para nombrar un administrador (cambie el correo):
-- insert into public.administradores (user_id) select id from auth.users where email = 'correo@ejemplo.com';

-- ===== Reglas del cuaderno: propia fila y cuenta aprobada =====
create policy "ver mi cuaderno" on public.cuadernos for select to authenticated
  using ((select auth.uid()) = user_id and (select public.esta_aprobado()));
create policy "crear mi cuaderno" on public.cuadernos for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.esta_aprobado()));
create policy "editar mi cuaderno" on public.cuadernos for update to authenticated
  using ((select auth.uid()) = user_id and (select public.esta_aprobado()))
  with check ((select auth.uid()) = user_id and (select public.esta_aprobado()));
create policy "borrar mi cuaderno" on public.cuadernos for delete to authenticated
  using ((select auth.uid()) = user_id and (select public.esta_aprobado()));

-- ===== Avisos por correo (función avisos-cuenta) =====
-- Requiere la función de supabase/functions/avisos-cuenta y sus secretos.
create extension if not exists pg_net;
alter table public.perfiles add column if not exists aviso_registro timestamptz;
alter table public.perfiles add column if not exists aviso_estado text;

create or replace function public.avisar_cambio_cuenta() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.estado is distinct from old.estado then
    perform net.http_post(
      url := 'https://jdclfmlehqyedrwunoll.supabase.co/functions/v1/avisos-cuenta',
      body := jsonb_build_object('user_id', new.user_id),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 10000
    );
  end if;
  return new;
end $$;
revoke all on function public.avisar_cambio_cuenta() from public, anon, authenticated;

drop trigger if exists al_cambiar_cuenta on public.perfiles;
create trigger al_cambiar_cuenta after insert or update of estado on public.perfiles
  for each row execute function public.avisar_cambio_cuenta();

-- La función usa el rol interno service_role (nunca llega al navegador)
grant select, update (aviso_registro, aviso_estado) on public.perfiles to service_role;
grant select on public.administradores to service_role;
