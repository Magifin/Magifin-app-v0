-- User database: requests for an insurance offer, with what the insurance partner needs and nothing about taxes.
-- A user reads and cancels their own request. Magifin alone marks it as passed on to the partner.
create table public.insurance_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product text not null check (product in ('pension', 'long_term')),
  year integer not null check (year between 2026 and 2100),
  people smallint not null check (people in (1, 2)),
  -- Euros per person for the whole year. Empty: to be discussed.
  amount numeric(8, 2) check (amount > 0),
  has_contract boolean not null,
  rhythm text not null check (rhythm in ('month', 'year')),
  wish text not null check (wish in ('safe', 'growth', 'advice')),
  birth_date date not null,
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (char_length(phone) between 8 and 25),
  email text not null check (char_length(email) between 3 and 320),
  call_time text not null check (call_time in ('morning', 'noon', 'evening')),
  status text not null default 'new' check (status in ('new', 'passed_on', 'done', 'cancelled')),
  -- The row only exists after the person agreed to share it, so this is also the moment of the consent
  created_at timestamptz not null default now()
);

-- One open request for each person
create unique index insurance_requests_one_open on public.insurance_requests (user_id) where status in ('new', 'passed_on');
create index insurance_requests_user on public.insurance_requests (user_id);

revoke all on public.insurance_requests from anon, authenticated;
grant select, delete on public.insurance_requests to authenticated;
grant insert (product, year, people, amount, has_contract, rhythm, wish, birth_date, name, phone, email, call_time)
  on public.insurance_requests to authenticated;
grant update (status) on public.insurance_requests to authenticated;
grant all on public.insurance_requests to service_role;

alter table public.insurance_requests enable row level security;
create policy "read own requests" on public.insurance_requests for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "add own requests" on public.insurance_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);
-- Erased while nobody else has it. After that it stays as cancelled, so the partner can be told.
create policy "erase own new requests" on public.insurance_requests for delete to authenticated
  using ((select auth.uid()) = user_id and status = 'new');
create policy "cancel own requests" on public.insurance_requests for update to authenticated
  using ((select auth.uid()) = user_id and status = 'passed_on')
  with check ((select auth.uid()) = user_id and status = 'cancelled');
