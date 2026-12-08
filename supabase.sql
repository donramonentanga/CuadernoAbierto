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

create policy "ver mi cuaderno" on public.cuadernos
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "crear mi cuaderno" on public.cuadernos
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "editar mi cuaderno" on public.cuadernos
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "borrar mi cuaderno" on public.cuadernos
  for delete to authenticated using ((select auth.uid()) = user_id);
