-- Boxcoin balance and buying hearts: prices are fixed, the balance cannot go negative, nothing for anon.
begin;
select no_plan();

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);
insert into public.wallet_ledger (user_id, delta, reason) values
  ('a0000000-0000-4000-8000-00000000000a', 60, 'test'),
  ('b0000000-0000-4000-8000-00000000000b', 10, 'test');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

select is(public.get_boxcoins(), 60, 'balance is the sum of the ledger');
select is(public.buy_hearts(1), 40, 'one heart costs 20 and returns the new balance');
select throws_ok($$select public.buy_hearts(3)$$, 'P0001', 'insufficient_boxcoins', 'cannot buy three hearts with 40 coins');
select is(public.get_boxcoins(), 40, 'a refused purchase changes nothing');
select throws_ok($$select public.buy_hearts(2)$$, '22023', null, 'only 1 or 3 hearts are on sale');
select throws_ok($$select public.buy_hearts(0)$$, '22023', null, 'zero hearts is refused');
select is((select count(*)::int from public.wallet_ledger where user_id = 'a0000000-0000-4000-8000-00000000000a' and delta < 0), 1, 'one spend row');

-- another user's coins are separate
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is(public.get_boxcoins(), 10, 'each person sees their own balance');
select throws_ok($$select public.buy_hearts(1)$$, 'P0001', 'insufficient_boxcoins', 'ten coins are not enough for a heart');

-- not for anon
reset role;
set local role anon;
select throws_ok($$select public.buy_hearts(1)$$, '42501', null, 'anon cannot buy');
select throws_ok($$select public.get_boxcoins()$$, '42501', null, 'anon cannot read a balance');

select * from finish();
rollback;
