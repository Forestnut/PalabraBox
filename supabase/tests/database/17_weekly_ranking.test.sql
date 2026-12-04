-- Weekly ranking among friends.
begin;
select no_plan();

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false),
  ('c0000000-0000-4000-8000-00000000000c', false),
  ('d0000000-0000-4000-8000-00000000000d', true);
update public.profiles set display_name = 'Ola' where id = 'a0000000-0000-4000-8000-00000000000a';
update public.profiles set display_name = 'Bartek' where id = 'b0000000-0000-4000-8000-00000000000b';
update public.profiles set display_name = 'Celina' where id = 'c0000000-0000-4000-8000-00000000000c';
insert into public.friendships (a, b, requester, status) values
  ('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b', 'a0000000-0000-4000-8000-00000000000a', 'accepted');

insert into public.daily_activity (user_id, local_date, lessons_done) values
  ('a0000000-0000-4000-8000-00000000000a', public.pb_user_today('a0000000-0000-4000-8000-00000000000a'), 2),
  ('b0000000-0000-4000-8000-00000000000b', public.pb_user_today('a0000000-0000-4000-8000-00000000000a'), 5),
  ('c0000000-0000-4000-8000-00000000000c', public.pb_user_today('a0000000-0000-4000-8000-00000000000a'), 9),
  -- last week does not count
  ('a0000000-0000-4000-8000-00000000000a', date_trunc('week', public.pb_user_today('a0000000-0000-4000-8000-00000000000a')::timestamp)::date - 1, 7);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select is((select array_agg(display_name order by lessons desc, display_name) from public.get_weekly_ranking()), array['Bartek', 'Ola'], 'me and my friend, best first, and not a stranger');
select is((select lessons from public.get_weekly_ranking() where is_me), 2, 'only this week counts');
select is((select count(*)::int from public.get_weekly_ranking() where is_me), 1, 'exactly one row is me');

select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-00000000000d', true);
select throws_ok($$select * from public.get_weekly_ranking()$$, '28000', null, 'guests have no ranking');

reset role;
set local role anon;
select throws_ok($$select * from public.get_weekly_ranking()$$, '42501', null, 'anon cannot read the ranking');

select * from finish();
rollback;
