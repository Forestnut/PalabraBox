-- Owner tools for coins and outfits.
begin;
select no_plan();

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
select throws_ok($$select public.admin_grant_boxcoins('a0000000-0000-4000-8000-00000000000a', 100)$$, '42501', null, 'coins need the flag');
select throws_ok($$select public.admin_set_outfit('a0000000-0000-4000-8000-00000000000a', 'crown', true)$$, '42501', null, 'outfits need the flag');
select throws_ok($$select public.admin_user_outfits('a0000000-0000-4000-8000-00000000000a')$$, '42501', null, 'listing needs the flag');

reset role;
update public.profiles set role = 'admin' where id = 'b0000000-0000-4000-8000-00000000000b';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);

select is(public.admin_grant_boxcoins('a0000000-0000-4000-8000-00000000000a', 100), 100, 'granting returns the new balance');
select is(public.admin_grant_boxcoins('a0000000-0000-4000-8000-00000000000a', -30), 70, 'taking away works');
select throws_ok($$select public.admin_grant_boxcoins('a0000000-0000-4000-8000-00000000000a', -71)$$, 'P0001', null, 'the balance never goes below zero');
select throws_ok($$select public.admin_grant_boxcoins('a0000000-0000-4000-8000-00000000000a', 0)$$, '22023', null, 'zero is refused');
select throws_ok($$select public.admin_grant_boxcoins('a0000000-0000-4000-8000-00000000000a', 100001)$$, '22023', null, 'huge amounts are refused');
select throws_ok($$select public.admin_grant_boxcoins('c0000000-0000-4000-8000-00000000000c', 5)$$, '22023', null, 'unknown user is refused');

select lives_ok($$select public.admin_set_outfit('a0000000-0000-4000-8000-00000000000a', 'crown', true)$$, 'giving an outfit works');
select lives_ok($$select public.admin_set_outfit('a0000000-0000-4000-8000-00000000000a', 'crown', true)$$, 'giving it twice is harmless');
select is((select array_agg(x) from public.admin_user_outfits('a0000000-0000-4000-8000-00000000000a') x), array['crown'], 'the outfit is listed');
select throws_ok($$select public.admin_set_outfit('a0000000-0000-4000-8000-00000000000a', 'nope', true)$$, '22023', null, 'unknown outfit is refused');
select public.admin_set_outfit('a0000000-0000-4000-8000-00000000000a', 'crown', false);
select is((select count(*)::int from public.admin_user_outfits('a0000000-0000-4000-8000-00000000000a')), 0, 'taking it back removes it');

select * from finish();
rollback;
