-- =============================================
-- CoolestKidz — Sécurisation de l'admin
-- =============================================
-- À exécuter UNE FOIS dans Supabase → SQL Editor, APRÈS avoir créé
-- le compte admin dans Authentication → Users (voir DEPLOIEMENT.md).
--
-- Effet :
--   * tout le monde peut toujours LIRE (site public inchangé)
--   * seuls les comptes listés dans la table admin_users peuvent
--     ajouter / modifier / supprimer
-- =============================================

-- 1. Liste des administrateurs
create table if not exists admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz default now()
);

alter table admin_users enable row level security;

-- Personne ne peut lire/écrire cette table via l'API publique,
-- sauf un admin qui consulte sa propre ligne.
drop policy if exists "Admin lit sa ligne" on admin_users;
create policy "Admin lit sa ligne"
  on admin_users for select
  to authenticated
  using (user_id = auth.uid());

-- 2. Fonction de vérification
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from admin_users where user_id = auth.uid());
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- 3. Supprimer TOUTES les anciennes politiques (y compris les « ouvertes »)
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('products', 'sub_brands', 'site_settings')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- 4. Nouvelles politiques : lecture publique, écriture admin uniquement
do $$
declare t text;
begin
  foreach t in array array['products', 'sub_brands', 'site_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Lecture publique" on public.%I for select using (true)', t);
    execute format('create policy "Ajout admin" on public.%I for insert to authenticated with check (public.is_admin())', t);
    execute format('create policy "Modification admin" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('create policy "Suppression admin" on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

-- 5. Storage (bucket « products ») : lecture publique, écriture admin
drop policy if exists "Upload images (MVP)" on storage.objects;
drop policy if exists "Suppression images (MVP)" on storage.objects;
drop policy if exists "Upload images admin" on storage.objects;
drop policy if exists "Modification images admin" on storage.objects;
drop policy if exists "Suppression images admin" on storage.objects;

create policy "Upload images admin"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'products' and public.is_admin());

create policy "Modification images admin"
  on storage.objects for update to authenticated
  using (bucket_id = 'products' and public.is_admin());

create policy "Suppression images admin"
  on storage.objects for delete to authenticated
  using (bucket_id = 'products' and public.is_admin());

-- 6. Déclarer le(s) admin(s) — REMPLACE l'email par celui du compte créé
insert into admin_users (user_id, email)
select id, email from auth.users
where email = 'REMPLACE-PAR-TON-EMAIL@exemple.com'
on conflict (user_id) do nothing;

-- Vérification : doit afficher ton email
select * from admin_users;
