-- User database: an insurance request can ask for an answer by e-mail, and for one payment this year, then monthly ones.
-- Requests that are already there keep their answers.
alter table public.insurance_requests
  add column contact_by text not null default 'phone' check (contact_by in ('phone', 'email')),
  alter column phone drop not null,
  add constraint insurance_requests_phone_needed check (contact_by = 'email' or phone is not null),
  drop constraint insurance_requests_rhythm_check,
  add constraint insurance_requests_rhythm_check check (rhythm in ('month', 'year', 'once_then_month'));
grant insert (contact_by) on public.insurance_requests to authenticated;
