-- Guests are `authenticated` users: no table in public may grant the client roles write privileges,
-- except the explicit, RLS-guarded ones (profile fields, enrollments).
begin;
select no_plan();

select is(
  (select count(*)::int
     from information_schema.role_table_grants g
    where g.table_schema = 'public'
      and g.grantee in ('anon', 'authenticated')
      and g.privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
      and g.table_name not in ('enrollments', 'profiles')),
  0, 'client roles hold no write privilege on any other public table');

select is(
  (select count(*)::int
     from information_schema.role_table_grants g
    where g.table_schema = 'public' and g.grantee = 'anon' and g.table_name in
      ('profiles', 'enrollments', 'lesson_progress', 'daily_activity', 'wallet_ledger', 'user_outfits', 'quest_claims', 'friendships', 'gifts')),
  0, 'anon has no privilege on user tables');

select * from finish();
rollback;
