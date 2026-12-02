-- Self-service account deletion (GDPR erasure). Deleting the auth user cascades to profiles,
-- enrollments, lesson_progress, daily_activity and wallet_ledger (all reference auth.users on delete cascade).
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = v_user;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
