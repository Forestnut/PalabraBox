-- Daily quests: progress comes from today's verified lessons, a claim pays once per day, nothing for anon.
begin;
select no_plan();

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-00000000000a', false),
  ('b0000000-0000-4000-8000-00000000000b', false);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

select is((select count(*)::int from public.get_daily_quests()), 3, 'three quests');
select is((select progress from public.get_daily_quests() where quest_id = 'lessons_1'), 0, 'no lessons yet');
select throws_ok($$select public.claim_quest('lessons_1')$$, 'P0001', 'quest_not_done', 'cannot claim before finishing');

-- two lessons done today (as the verified-run function would record them)
reset role;
insert into public.daily_activity (user_id, local_date, lessons_done)
  values ('a0000000-0000-4000-8000-00000000000a', public.pb_user_today('a0000000-0000-4000-8000-00000000000a'), 2);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);

select is((select progress from public.get_daily_quests() where quest_id = 'lessons_3'), 2, 'progress is capped at the target and counts today');
select is((select progress from public.get_daily_quests() where quest_id = 'lessons_1'), 1, 'a finished quest shows its target');
select is(public.claim_quest('lessons_1'), 5, 'claiming pays 5 and returns the balance');
select is((select claimed from public.get_daily_quests() where quest_id = 'lessons_1'), true, 'now marked claimed');
select throws_ok($$select public.claim_quest('lessons_1')$$, 'P0001', 'already_claimed', 'paid once per day');
select throws_ok($$select public.claim_quest('lessons_3')$$, 'P0001', 'quest_not_done', 'two lessons do not finish the three-lesson quest');
select throws_ok($$select public.claim_quest('lessons_9')$$, '22023', null, 'unknown quest refused');
select is(public.get_boxcoins(), 5, 'only one payout reached the ledger');

-- another person starts from zero
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
select is((select max(progress) from public.get_daily_quests()), 0, 'progress is per person');
select is((select count(*)::int from public.quest_claims), 0, 'rls hides other claims');

reset role;
set local role anon;
select throws_ok($$select * from public.get_daily_quests()$$, '42501', null, 'anon cannot list quests');
select throws_ok($$select public.claim_quest('lessons_1')$$, '42501', null, 'anon cannot claim');

select * from finish();
rollback;
