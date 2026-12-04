-- Friends: codes, requests, acceptance, what a friend can see, nothing for guests or anon.
begin;
select no_plan();

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false),
  ('c0000000-0000-4000-8000-00000000000c', false),
  ('d0000000-0000-4000-8000-00000000000d', true);
update public.profiles set display_name = 'Ala' where id = 'a0000000-0000-4000-8000-00000000000a';
update public.profiles set display_name = 'Bartek' where id = 'b0000000-0000-4000-8000-00000000000b';
insert into public.daily_activity (user_id, local_date, lessons_done) values
  ('b0000000-0000-4000-8000-00000000000b', public.pb_user_today('b0000000-0000-4000-8000-00000000000b'), 1),
  ('b0000000-0000-4000-8000-00000000000b', public.pb_user_today('b0000000-0000-4000-8000-00000000000b') - 1, 2);
insert into public.user_outfits (user_id, outfit_id, slot, equipped) values
  ('b0000000-0000-4000-8000-00000000000b', 'crown', 'head', true),
  ('b0000000-0000-4000-8000-00000000000b', 'cap', 'head', false);

select is((select count(*)::int from public.profiles where friend_code ~ '^[A-HJ-NP-Z2-9]{8}$'), 4, 'every profile has a friend code');
select is(public.pb_streak('b0000000-0000-4000-8000-00000000000b'), 2, 'streak counts consecutive days ending today');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","is_anonymous":false}', true);

select matches(public.get_my_friend_code(), '^[A-HJ-NP-Z2-9]{8}$', 'I can read my own code');
select throws_ok($$select public.send_friend_request('ZZZZZZZZ')$$, 'P0002', 'unknown_code', 'unknown code');
select throws_ok(format($$select public.send_friend_request(%L)$$, public.get_my_friend_code()), '22023', null, 'cannot add yourself');

reset role;
select set_config('test.bcode', (select friend_code from public.profiles where id = 'b0000000-0000-4000-8000-00000000000b'), true);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","is_anonymous":false}', true);

select lives_ok($$select public.send_friend_request(current_setting('test.bcode'))$$, 'send a request by code');
select throws_ok($$select public.send_friend_request(current_setting('test.bcode'))$$, 'P0001', 'already_connected', 'no duplicate request');
select is((select relation from public.get_friends() where display_name = 'Bartek'), 'outgoing', 'I see my request as outgoing');
select is((select streak from public.get_friends() where display_name = 'Bartek'), 0, 'a pending request shows no stats');

-- Bartek accepts
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-00000000000b","is_anonymous":false}', true);
select is((select relation from public.get_friends() where display_name = 'Ala'), 'incoming', 'Bartek sees the request');
select throws_ok($$select public.respond_friend_request('b0000000-0000-4000-8000-00000000000b', true)$$, 'P0002', 'no_request', 'cannot accept your own request');
select lives_ok($$select public.respond_friend_request('a0000000-0000-4000-8000-00000000000a', true)$$, 'accept');

-- now Ala sees Bartek's Boxik and stats, nothing else
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","is_anonymous":false}', true);
select is((select relation from public.get_friends() where display_name = 'Bartek'), 'friend', 'now friends');
select is((select streak from public.get_friends() where display_name = 'Bartek'), 2, 'a friend sees the streak');
select is((select outfits from public.get_friends() where display_name = 'Bartek'), array['crown'], 'a friend sees only worn outfits');
select throws_ok($$select * from public.friendships$$, '42501', null, 'the table itself is not readable');

select lives_ok($$select public.remove_friend('b0000000-0000-4000-8000-00000000000b')$$, 'remove a friend');
select is((select count(*)::int from public.get_friends()), 0, 'gone for both');

-- strangers cannot respond to or remove what is not theirs
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-00000000000c', true);
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-00000000000c","is_anonymous":false}', true);
select throws_ok($$select public.respond_friend_request('a0000000-0000-4000-8000-00000000000a', true)$$, 'P0002', 'no_request', 'no request to accept');

-- guests have no friends
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-00000000000d', true);
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-00000000000d","is_anonymous":true}', true);
select throws_ok($$select public.get_my_friend_code()$$, '28000', null, 'guests have no friend code');
select throws_ok($$select * from public.get_friends()$$, '28000', null, 'guests cannot list friends');

reset role;
set local role anon;
select throws_ok($$select * from public.get_friends()$$, '42501', null, 'anon cannot list');
select throws_ok($$select public.send_friend_request('AAAAAAAA')$$, '42501', null, 'anon cannot send');

select * from finish();
rollback;
