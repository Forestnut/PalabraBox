-- Shared streaks and gifts between friends.
begin;
select no_plan();

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false),
  ('c0000000-0000-4000-8000-00000000000c', false);
update public.profiles set display_name = 'Ala' where id = 'a0000000-0000-4000-8000-00000000000a';
update public.profiles set display_name = 'Bartek' where id = 'b0000000-0000-4000-8000-00000000000b';

-- Ala and Bartek are friends; Ala is not friends with Celina
insert into public.friendships (a, b, requester, status) values
  ('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b', 'a0000000-0000-4000-8000-00000000000a', 'accepted');

-- both active today and yesterday, only Ala the day before
insert into public.daily_activity (user_id, local_date, lessons_done)
select u, public.pb_user_today(u) - k, 1
  from (values ('a0000000-0000-4000-8000-00000000000a'::uuid), ('b0000000-0000-4000-8000-00000000000b'::uuid)) as t(u),
       generate_series(0, 1) as k;
insert into public.daily_activity (user_id, local_date, lessons_done)
  values ('a0000000-0000-4000-8000-00000000000a', public.pb_user_today('a0000000-0000-4000-8000-00000000000a') - 2, 1);

select is(public.pb_shared_streak('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b'), 2, 'shared streak counts only days both did a lesson');
select is(public.pb_streak('a0000000-0000-4000-8000-00000000000a'), 3, 'Ala alone has three days');

insert into public.wallet_ledger (user_id, delta, reason) values ('a0000000-0000-4000-8000-00000000000a', 25, 'test');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

select is((select shared_streak from public.get_friends() where display_name = 'Bartek'), 2, 'get_friends carries the shared streak');
select is((select gifted_today from public.get_friends() where display_name = 'Bartek'), false, 'nothing sent yet');
select is(public.send_gift('b0000000-0000-4000-8000-00000000000b'), 15, 'a gift costs the sender 10');
select throws_ok($$select public.send_gift('b0000000-0000-4000-8000-00000000000b')$$, 'P0001', 'gift_today', 'one gift per friend per day');
select is((select gifted_today from public.get_friends() where display_name = 'Bartek'), true, 'marked as sent today');
select throws_ok($$select public.send_gift('c0000000-0000-4000-8000-00000000000c')$$, 'P0002', 'not_friends', 'only friends');
select throws_ok($$select * from public.gifts$$, '42501', null, 'the gifts table is not readable');

select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is(public.get_boxcoins(), 10, 'the receiver got the 10 coins');
select is((select count(*)::int from public.get_new_gifts()), 1, 'one new gift');
select is((select count(*)::int from public.get_new_gifts()), 0, 'seen once, not shown again');
select is(public.send_gift('a0000000-0000-4000-8000-00000000000a'), 0, 'a received gift can be passed on');
select throws_ok($$select public.send_gift('a0000000-0000-4000-8000-00000000000a')$$, 'P0001', null, 'and with no coins left (or already gifted today) nothing more goes out');

reset role;
set local role anon;
select throws_ok($$select public.send_gift('a0000000-0000-4000-8000-00000000000a')$$, '42501', null, 'anon cannot gift');
select throws_ok($$select * from public.get_new_gifts()$$, '42501', null, 'anon cannot read gifts');

select * from finish();
rollback;
