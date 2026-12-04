-- Outfit shop: server-side prices, one worn outfit per slot, nothing for anon, no direct writes.
begin;
select no_plan();

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);
insert into public.wallet_ledger (user_id, delta, reason) values
  ('a0000000-0000-4000-8000-00000000000a', 200, 'test'),
  ('b0000000-0000-4000-8000-00000000000b', 10, 'test');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

select is(public.buy_outfit('party_hat'), 160, 'party hat costs 40');
select is((select equipped from public.get_my_outfits() where outfit_id = 'party_hat'), true, 'a bought outfit is worn');
select throws_ok($$select public.buy_outfit('party_hat')$$, 'P0001', 'already_owned', 'cannot buy twice');
select is(public.get_boxcoins(), 160, 'a refused purchase changes nothing');
select throws_ok($$select public.buy_outfit('tuxedo')$$, '22023', null, 'unknown outfit refused');

select is(public.buy_outfit('crown'), 10, 'crown costs 150');
select is((select equipped from public.get_my_outfits() where outfit_id = 'party_hat'), false, 'the crown replaced the hat in the head slot');
select is((select count(*)::int from public.get_my_outfits() where equipped), 1, 'one worn outfit');
select throws_ok($$select public.buy_outfit('sunglasses')$$, 'P0001', 'insufficient_boxcoins', 'not enough coins');

select lives_ok($$select public.equip_outfit('party_hat', true)$$, 'wear an owned outfit');
select is((select equipped from public.get_my_outfits() where outfit_id = 'crown'), false, 'wearing one takes off the other in its slot');
select lives_ok($$select public.equip_outfit('party_hat', false)$$, 'take it off');
select is((select count(*)::int from public.get_my_outfits() where equipped), 0, 'nothing worn');
select throws_ok($$select public.equip_outfit('cap', true)$$, 'P0001', 'not_owned', 'cannot wear what you do not own');

-- other people see only their own wardrobe
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is((select count(*)::int from public.get_my_outfits()), 0, 'wardrobes are separate');
select is((select count(*)::int from public.user_outfits), 0, 'rls hides other wardrobes');
select throws_ok($$insert into public.user_outfits (user_id, outfit_id, slot) values ('b0000000-0000-4000-8000-00000000000b', 'crown', 'head')$$, '42501', null, 'no direct insert');

reset role;
set local role anon;
select throws_ok($$select public.buy_outfit('cap')$$, '42501', null, 'anon cannot buy');
select throws_ok($$select * from public.get_my_outfits()$$, '42501', null, 'anon cannot list');

select * from finish();
rollback;
