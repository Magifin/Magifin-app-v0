-- Database of the users: accounts, simulations and documents.
-- For a new, empty Supabase project in Frankfurt (eu-central-1). Replaces scripts 001 to 004.
-- The tax rules are in another project (script 005).
-- Every row and every file belongs to one account, and only that account can reach it.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  first_name text,
  last_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.simulations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tax_year integer not null check (tax_year between 2020 and 2100),
  name text not null default 'Ma simulation',
  description text,
  wizard_answers jsonb not null,
  tax_result jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index simulations_user_created on public.simulations (user_id, created_at desc);

-- One row per file. The file itself is in the private "documents" bucket, at `path`.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (category in ('income', 'advantages', 'proofs', 'other')),
  tax_year integer check (tax_year between 2010 and 2100),
  name text not null check (char_length(name) between 1 and 200),
  path text not null unique check (split_part(path, '/', 1) = user_id::text),
  mime_type text not null,
  size integer not null check (size > 0),
  created_at timestamptz not null default now()
);
create index documents_user_created on public.documents (user_id, created_at desc);

-- Rights: visitors without an account reach nothing
revoke all on public.profiles, public.simulations, public.documents from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.simulations to authenticated;
grant select, insert, delete on public.documents to authenticated;
grant all on public.profiles, public.simulations, public.documents to service_role;

alter table public.profiles enable row level security;
alter table public.simulations enable row level security;
alter table public.documents enable row level security;

create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own simulations" on public.simulations for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own documents" on public.documents for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Not reachable through the API
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- A profile for every new account
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data ->> 'last_name')
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Files: private, 10 MB each, at most 100 per account, in a folder named after the account
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']);

create function private.can_add_document() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 100 from storage.objects
  where bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;
revoke all on function private.can_add_document() from public;
grant execute on function private.can_add_document() to authenticated;

create policy "read own files" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "add own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.can_add_document()));
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
