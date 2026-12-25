-- PTSI-Hub — Schéma PostgreSQL & politiques de sécurité RLS (Supabase offre gratuite 0 €)
-- Exécuter ce script dans le SQL Editor de votre projet Supabase.
-- Puis créer manuellement le compte auteur unique (avec "Allow new users to sign up" = OFF)
-- et exécuter : insert into public.app_authors (user_id) values ('<UUID_AUTEUR>');

create extension if not exists pgcrypto;

-- 1. Table des auteurs autorisés (auteur unique)
-- Aucune politique publique : seul l'administrateur SQL / Dashboard gère cette table.
create table if not exists public.app_authors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.app_authors enable row level security;

create or replace function public.is_author()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_authors
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_author() from public;
grant execute on function public.is_author() to anon, authenticated;

-- 2. Table des matières
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null check (category in ('Principale', 'Annexe')),
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Table des thèmes (optionnels, rattachés à une matière)
create table if not exists public.themes (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (subject_id, name)
);

-- 4. Table des chapitres
-- ON DELETE SET NULL sur theme_id garantit la conservation des chapitres sans thème
-- lors de la suppression d'un thème (SPEC.md §3.2.3).
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  theme_id uuid references public.themes (id) on delete set null,
  slug text not null,
  title text not null,
  keywords text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'published')),
  updated_at date not null default current_date,
  resources jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (subject_id, slug)
);

-- Migration idempotente pour les instances existantes créées avant l'ajout de sort_order sur chapters
alter table public.chapters
  add column if not exists sort_order integer not null default 0;

create index if not exists idx_subjects_sort_order on public.subjects (sort_order);
create index if not exists idx_themes_subject_id on public.themes (subject_id);
create index if not exists idx_themes_sort_order on public.themes (subject_id, sort_order);
create index if not exists idx_chapters_subject_id on public.chapters (subject_id);
create index if not exists idx_chapters_theme_id on public.chapters (theme_id);
create index if not exists idx_chapters_status on public.chapters (status);
create index if not exists idx_chapters_sort_order on public.chapters (subject_id, sort_order);

-- 5. Privilèges SQL explicites (indispensables en complément de RLS sur Supabase)
grant usage on schema public to anon, authenticated;
revoke all on table public.app_authors from anon, authenticated;
grant select on table public.subjects, public.themes, public.chapters to anon;
grant select, insert, update, delete on table public.subjects, public.themes, public.chapters to authenticated;

-- 6. Activation RLS stricte sur toutes les tables métier
alter table public.subjects enable row level security;
alter table public.themes enable row level security;
alter table public.chapters enable row level security;

-- Politiques subjects : lecture publique, écriture auteur unique
drop policy if exists "subjects_public_read" on public.subjects;
create policy "subjects_public_read"
  on public.subjects
  for select
  to anon, authenticated
  using (true);

drop policy if exists "subjects_author_insert" on public.subjects;
create policy "subjects_author_insert"
  on public.subjects
  for insert
  to authenticated
  with check (public.is_author());

drop policy if exists "subjects_author_update" on public.subjects;
create policy "subjects_author_update"
  on public.subjects
  for update
  to authenticated
  using (public.is_author())
  with check (public.is_author());

drop policy if exists "subjects_author_delete" on public.subjects;
create policy "subjects_author_delete"
  on public.subjects
  for delete
  to authenticated
  using (public.is_author());

-- Politiques themes : lecture publique, écriture auteur unique
drop policy if exists "themes_public_read" on public.themes;
create policy "themes_public_read"
  on public.themes
  for select
  to anon, authenticated
  using (true);

drop policy if exists "themes_author_insert" on public.themes;
create policy "themes_author_insert"
  on public.themes
  for insert
  to authenticated
  with check (public.is_author());

drop policy if exists "themes_author_update" on public.themes;
create policy "themes_author_update"
  on public.themes
  for update
  to authenticated
  using (public.is_author())
  with check (public.is_author());

drop policy if exists "themes_author_delete" on public.themes;
create policy "themes_author_delete"
  on public.themes
  for delete
  to authenticated
  using (public.is_author());

-- Politiques chapters :
-- - Anonyme : lecture EXCLUSIVEMENT sur les chapitres status = 'published'.
-- - Authentifié : lecture publiés + brouillons uniquement si public.is_author().
-- - Écriture : strictement réservée à public.is_author().
drop policy if exists "chapters_anon_read_published" on public.chapters;
create policy "chapters_anon_read_published"
  on public.chapters
  for select
  to anon
  using (status = 'published');

drop policy if exists "chapters_auth_read" on public.chapters;
create policy "chapters_auth_read"
  on public.chapters
  for select
  to authenticated
  using (status = 'published' or public.is_author());

drop policy if exists "chapters_author_insert" on public.chapters;
create policy "chapters_author_insert"
  on public.chapters
  for insert
  to authenticated
  with check (public.is_author());

drop policy if exists "chapters_author_update" on public.chapters;
create policy "chapters_author_update"
  on public.chapters
  for update
  to authenticated
  using (public.is_author())
  with check (public.is_author());

drop policy if exists "chapters_author_delete" on public.chapters;
create policy "chapters_author_delete"
  on public.chapters
  for delete
  to authenticated
  using (public.is_author());

-- 6. Bucket Storage gratuit pour les fichiers .apkg et .pdf
-- Limite serveur alignée sur le plafond client maximal (25 Mio).
insert into storage.buckets (id, name, public, file_size_limit)
values ('ptsi-files', 'ptsi-files', true, 26214400)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

drop policy if exists "ptsi_files_public_read" on storage.objects;
create policy "ptsi_files_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'ptsi-files');

drop policy if exists "ptsi_files_author_insert" on storage.objects;
create policy "ptsi_files_author_insert"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'ptsi-files' and public.is_author());

drop policy if exists "ptsi_files_author_update" on storage.objects;
create policy "ptsi_files_author_update"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'ptsi-files' and public.is_author())
  with check (bucket_id = 'ptsi-files' and public.is_author());

drop policy if exists "ptsi_files_author_delete" on storage.objects;
create policy "ptsi_files_author_delete"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'ptsi-files' and public.is_author());
