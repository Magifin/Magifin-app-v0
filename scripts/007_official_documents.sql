-- User database: a category for the documents that the tax administration sends
alter table public.documents drop constraint documents_category_check;
alter table public.documents add constraint documents_category_check
  check (category in ('income', 'advantages', 'proofs', 'official', 'other'));
