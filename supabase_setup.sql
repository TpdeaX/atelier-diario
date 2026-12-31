-- =====================================================================
-- Ecosistema OMNI (Directorio, Atelier Diario, UNUmbral, OMNI ARENA)
-- Acceso solo para tu usuario. Se puede ejecutar las veces que haga falta.
--
-- ANTES: 1) Supabase -> Authentication -> Users -> Add user -> Create new user
--           (tu correo y una contraseña, con "Auto Confirm User" marcado).
--        2) Supabase -> Authentication -> Providers / Sign In -> DESACTIVA
--           "Allow new users to sign up" para que nadie más pueda registrarse.
--        3) Inicia sesión con tu usuario en tus apps.
-- DESPUÉS: pega todo esto en SQL Editor -> New query -> Run.
-- =====================================================================

-- 0. Sin exactamente un usuario no se toca nada.
do $$
declare total integer := (select count(*) from auth.users);
begin
  if total <> 1 then
    raise exception 'Debe haber exactamente un usuario (el tuyo) en Authentication -> Users. Ahora hay %.', total;
  end if;
end $$;

-- 1. Tabla de cuadernos digitales y anotaciones sobre PDFs
create table if not exists public.atelier_documents (
  space_code text not null,
  id text not null,
  title text not null,
  kind text not null default 'notebook',
  paper text not null default 'dotted',
  page_count integer not null default 1,
  pages jsonb not null default '{}'::jsonb,
  pdf_storage_path text,
  updated_at bigint not null,
  primary key (space_code, id)
);

-- 2. Tabla unificada de estado y configuraciones de todo el ecosistema
--    Scopes: 'directory_config' | 'atelier_profile' | 'unumbral_backup' | 'arena_profile'
create table if not exists public.ecosystem_state (
  space_code text not null,
  scope text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at bigint not null,
  primary key (space_code, scope)
);

-- 3. Habilitar sincronización en vivo (Realtime) de forma segura e idempotente
do $$
begin
  alter publication supabase_realtime add table public.atelier_documents;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ecosystem_state;
exception when duplicate_object then null;
end $$;

-- 4. Seguridad: solo tu usuario puede leer y escribir
alter table public.atelier_documents enable row level security;
alter table public.ecosystem_state enable row level security;

-- Sin sesión no hay ni permiso de lectura: las apps avisan en vez de recibir listas vacías.
revoke all on public.atelier_documents, public.ecosystem_state from anon;
grant select, insert, update, delete on public.atelier_documents, public.ecosystem_state to authenticated;

-- 5. Bucket privado para los PDF sincronizados entre dispositivos
insert into storage.buckets (id, name, public)
values ('atelier-pdfs', 'atelier-pdfs', false)
on conflict (id) do update set public = false;

do $$
declare
  dueno uuid := (select id from auth.users);
  p record;
  t text;
begin
  -- Se quitan todas las reglas anteriores: se suman entre sí y una abierta dejaría la puerta abierta.
  for p in
    select schemaname, tablename, policyname from pg_policies
    where (schemaname = 'public' and tablename in ('atelier_documents', 'ecosystem_state'))
       or (schemaname = 'storage' and tablename = 'objects'
           and (policyname like 'atelier_pdfs%' or concat(qual, with_check) like '%atelier-pdfs%'))
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;

  foreach t in array array['atelier_documents', 'ecosystem_state'] loop
    execute format('create policy solo_dueno on public.%I for all to authenticated using (auth.uid() = %L) with check (auth.uid() = %L)', t, dueno, dueno);
  end loop;

  execute format('create policy atelier_pdfs_dueno on storage.objects for all to authenticated using (bucket_id = %L and auth.uid() = %L) with check (bucket_id = %L and auth.uid() = %L)',
    'atelier-pdfs', dueno, 'atelier-pdfs', dueno);
end $$;
