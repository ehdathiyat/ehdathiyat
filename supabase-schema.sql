-- EHDATHIYAT: Supabase database setup
-- Run this entire script in Supabase > SQL Editor.
-- Do NOT put the service_role key in website files.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'writer' check (role in ('owner','editor','writer','analyst')),
  created_at timestamptz not null default now()
);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'تقارير وتحقيقات',
  summary text,
  body text,
  image_url text,
  status text not null default 'draft' check (status in ('draft','published')),
  author_id uuid references auth.users(id) on delete set null default auth.uid(),
  author_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.authors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  specialty text,
  bio text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text,
  description text,
  cover_url text,
  link_url text,
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now()
);

create or replace function public.current_role()
returns text language sql stable security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_owner_or_editor()
returns boolean language sql stable security definer
set search_path = public
as $$
  select coalesce(public.current_role() in ('owner','editor'), false)
$$;

-- Automatically create a basic writer profile for each invited/auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, display_name, role)
  values(new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), 'writer')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.articles enable row level security;
alter table public.authors enable row level security;
alter table public.books enable row level security;

-- Profiles: users can see team profiles; only owner can change roles.
drop policy if exists "profiles visible to signed in" on public.profiles;
create policy "profiles visible to signed in" on public.profiles
for select to authenticated using (true);
drop policy if exists "owner manages profiles" on public.profiles;
create policy "owner manages profiles" on public.profiles
for update to authenticated using (public.current_role()='owner')
with check (public.current_role()='owner');

-- Articles: public sees published stories. Staff sees drafts; authors edit their own.
drop policy if exists "published articles public" on public.articles;
create policy "published articles public" on public.articles
for select to anon, authenticated using (
  status='published' or (auth.uid() is not null and (public.is_owner_or_editor() or author_id=auth.uid()))
);
drop policy if exists "staff create articles" on public.articles;
create policy "staff create articles" on public.articles
for insert to authenticated with check (
  public.current_role() in ('owner','editor','writer','analyst')
);
drop policy if exists "staff update articles" on public.articles;
create policy "staff update articles" on public.articles
for update to authenticated using (
  public.is_owner_or_editor() or author_id=auth.uid()
) with check (
  public.is_owner_or_editor() or author_id=auth.uid()
);
drop policy if exists "editors delete articles" on public.articles;
create policy "editors delete articles" on public.articles
for delete to authenticated using (public.is_owner_or_editor());

-- Author and analyst profiles: public can see active profiles; owner/editor manage.
drop policy if exists "active authors public" on public.authors;
create policy "active authors public" on public.authors
for select to anon, authenticated using (is_active=true or public.is_owner_or_editor());
drop policy if exists "editors manage authors" on public.authors;
create policy "editors manage authors" on public.authors
for all to authenticated using (public.is_owner_or_editor())
with check (public.is_owner_or_editor());

-- Books: public sees published books; owner/editor manage.
drop policy if exists "published books public" on public.books;
create policy "published books public" on public.books
for select to anon, authenticated using (status='published' or public.is_owner_or_editor());
drop policy if exists "editors manage books" on public.books;
create policy "editors manage books" on public.books
for all to authenticated using (public.is_owner_or_editor())
with check (public.is_owner_or_editor());

-- Public image bucket. Upload paths must begin with the uploader's auth UID.
insert into storage.buckets (id, name, public)
values ('ehdathiyat-media','ehdathiyat-media',true)
on conflict (id) do nothing;

drop policy if exists "public read ehdathiyat media" on storage.objects;
create policy "public read ehdathiyat media" on storage.objects
for select to anon, authenticated using (bucket_id='ehdathiyat-media');

drop policy if exists "team upload own media" on storage.objects;
create policy "team upload own media" on storage.objects
for insert to authenticated with check (
  bucket_id='ehdathiyat-media' and (storage.foldername(name))[1]=auth.uid()::text
);

drop policy if exists "team update own media" on storage.objects;
create policy "team update own media" on storage.objects
for update to authenticated using (
  bucket_id='ehdathiyat-media' and (storage.foldername(name))[1]=auth.uid()::text
) with check (
  bucket_id='ehdathiyat-media' and (storage.foldername(name))[1]=auth.uid()::text
);

drop policy if exists "team delete own media" on storage.objects;
create policy "team delete own media" on storage.objects
for delete to authenticated using (
  bucket_id='ehdathiyat-media' and (storage.foldername(name))[1]=auth.uid()::text
);

-- After creating your own account, promote YOUR user to owner.
-- Replace the email with the exact email used for your owner account:
-- update public.profiles
-- set role='owner', display_name='ميار شرف الدين'
-- where id=(select id from auth.users where email='YOUR-EMAIL-HERE');
--
-- To change a teammate's role:
-- update public.profiles set role='editor' where id=(select id from auth.users where email='TEAMMATE-EMAIL');
-- Allowed roles: owner, editor, writer, analyst.
