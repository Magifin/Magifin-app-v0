-- User database: a person erases their own account. Their profile, simulations, documents, declarations and
-- insurance requests go with it (on delete cascade).
-- The files come first, through the storage: a file without its row would stay there for ever.
create function private.delete_own_account() returns text
language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
begin
  if account is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- An open session is not enough, for example on a shared computer: the password was typed just before
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as proof
    where proof ->> 'method' = 'password'
      and to_timestamp((proof ->> 'timestamp')::bigint) > now() - interval '5 minutes'
  ) then
    return 'password_needed';
  end if;
  if exists (
    select 1 from storage.objects
    where bucket_id = 'documents' and (storage.foldername(name))[1] = account::text
  ) then
    return 'files_left';
  end if;
  delete from auth.users where id = account;
  return 'deleted';
end;
$$;
revoke all on function private.delete_own_account() from public;
grant execute on function private.delete_own_account() to authenticated;

-- What the site can call. It takes no account as an answer: only the signed-in one can go.
create function public.delete_own_account() returns text
language sql security invoker set search_path = '' as $$ select private.delete_own_account(); $$;
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
