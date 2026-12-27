-- User database: a free account keeps 3 files (the tax return and two others), an account that unlocked a declaration keeps 100.
-- Files that are already there always stay. The same numbers are in lib/documents.ts.
create or replace function private.can_add_document() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < (
    case when exists (select 1 from public.declaration_access where user_id = (select auth.uid())) then 100 else 3 end
  )
  from storage.objects
  where bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;
