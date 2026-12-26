-- Which declarations an account has paid for. One row opens one declaration year.
-- Users can only read their own rows: Magifin alone adds them, after a payment.
create table public.declaration_access (
  user_id uuid not null references auth.users (id) on delete cascade,
  filing_year integer not null check (filing_year between 2020 and 2100),
  source text not null check (source in ('purchase', 'subscription', 'test')),
  created_at timestamptz not null default now(),
  primary key (user_id, filing_year)
);

revoke all on public.declaration_access from anon, authenticated;
grant select on public.declaration_access to authenticated;
grant all on public.declaration_access to service_role;

alter table public.declaration_access enable row level security;
create policy "read own access" on public.declaration_access for select to authenticated
  using ((select auth.uid()) = user_id);
