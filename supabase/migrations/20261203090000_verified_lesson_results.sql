-- Server-side answer verification + admin test tools.
--
-- complete_lesson() used to trust a client-supplied {"correct","total"} pair, so any signed-in user could
-- claim a perfect run for any lesson (Codex P1 on PR #25). It now takes the learner's FIRST-attempt answer
-- per exercise and grades each one against the stored content, using the same rules as the app
-- (src/course/text.ts): choice exercises compare lexeme ids; typed and word-bank answers are normalised
-- (lowercase words, punctuation dropped), accents and one-letter typos are forgiven where the app forgives them.
--
-- Known limit, by design: lessons are played offline-first, so the exercise payload (including the answers)
-- reaches the device. A determined user can still read the answers from the payload and submit them; what this
-- closes is claiming results without answering, and the payout stays capped per lesson (10 first time + two
-- 5-coin stamp upgrades).
--
-- Also here: profiles.is_admin plus admin_* functions (test shortcuts for the owner, no effect for anyone else),
-- and import_guest_progress() for progress played as a guest (stamps only, no coins: it cannot be verified).

-- ------------------------------------------------------------------ text helpers (mirror src/course/text.ts)
-- Word = letters/digits (Latin incl. Latin-1/Extended-A/B ranges: es, en, pl) with inner ' or -.
create function public.pb_answer_key(p_text text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select coalesce(lower(string_agg(m[1], ' ' order by n)), '')
  from regexp_matches(
         replace(p_text, '’', ''''),
         '([a-zA-Z0-9À-ɏ]+(?:[''-][a-zA-Z0-9À-ɏ]+)*)',
         'g') with ordinality as t(m, n)
$$;

-- Letters that Unicode NFD splits into base letter + mark (matches the app's stripAccents); ł, ø, ß stay.
create function public.pb_strip_accents(p_text text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select translate(p_text, 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿāăąćĉċčďēĕėęěĝğġģĥĩīĭįĵķĺļľńņňōŏőŕŗřśŝşšţťũūŭůűųŵŷźżžơưǎǐǒǔǖǘǚǜǟǡǧǩǫǭǰǵǹǻȁȃȅȇȉȋȍȏȑȓȕȗșțȟȧȩȫȭȯȱȳ', 'aaaaaaceeeeiiiinooooouuuuyyaaaccccdeeeeegggghiiiijklllnnnooorrrssssttuuuuuuwyzzzouaiouuuuuaagkoojgnaaaeeiioorruusthaeooooy')
$$;

-- true when a and b differ by at most one inserted, deleted or replaced character
create function public.pb_within_one_edit(a text, b text)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  la integer := length(a);
  lb integer := length(b);
  i integer := 1;
  j integer := 1;
  edits integer := 0;
begin
  if abs(la - lb) > 1 then return false; end if;
  while i <= la and j <= lb loop
    if substr(a, i, 1) = substr(b, j, 1) then
      i := i + 1;
      j := j + 1;
    else
      edits := edits + 1;
      if edits > 1 then return false; end if;
      if la > lb then
        i := i + 1;
      elsif lb > la then
        j := j + 1;
      else
        i := i + 1;
        j := j + 1;
      end if;
    end if;
  end loop;
  return edits + (la - i + 1) + (lb - j + 1) <= 1;
end
$$;

-- 'correct' | 'accent' | 'typo' | 'wrong'  (same order and rules as gradeText in the app;
-- a one-letter slip is forgiven only for accepted answers of at least 6 characters)
create function public.pb_grade_text(p_input text, p_accepted text[])
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  given text := public.pb_answer_key(p_input);
  bare text;
  k text;
begin
  if given = '' then return 'wrong'; end if;
  foreach k in array p_accepted loop
    if public.pb_answer_key(k) = given then return 'correct'; end if;
  end loop;
  bare := public.pb_strip_accents(given);
  foreach k in array p_accepted loop
    if public.pb_strip_accents(public.pb_answer_key(k)) = bare then return 'accent'; end if;
  end loop;
  foreach k in array p_accepted loop
    k := public.pb_answer_key(k);
    if length(k) >= 6 and public.pb_within_one_edit(k, given) then return 'typo'; end if;
  end loop;
  return 'wrong';
end
$$;

-- ------------------------------------------------------------------ grading one exercise
-- Exercise types the app can play (and therefore the ones a run must answer).
create function public.pb_playable_type(p_type public.exercise_type)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select p_type in ('translate_choice', 'listen_choice', 'fill_blank', 'word_bank', 'type_translation', 'listen_type')
$$;

-- Accepted texts (main text first, then variants) of a sentence in one language.
create function public.pb_accepted_texts(p_sentence_id uuid, p_lang text, p_dialect text)
returns text[]
language sql
stable
set search_path = public, pg_temp
as $$
  select array[t.text] || t.accepted_variants
  from public.sentence_texts t
  where t.sentence_id = p_sentence_id and t.lang = p_lang
  order by public.dialect_rank(t.dialect, p_dialect)
  limit 1
$$;

-- p_answer: the chosen lexeme id (choice exercises) or the typed / assembled text.
create function public.pb_grade_exercise(p_exercise_id uuid, p_answer text)
returns boolean
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  ex public.exercises;
  c public.courses;
  v_expected text;
  v_accepted text[];
begin
  select * into ex from public.exercises where id = p_exercise_id;
  if not found or p_answer is null then return false; end if;
  select co.* into c
    from public.lessons l
    join public.units u on u.id = l.unit_id
    join public.courses co on co.id = u.course_id
   where l.id = ex.lesson_id;

  if ex.type in ('translate_choice', 'listen_choice', 'fill_blank') then
    select el.lexeme_id::text into v_expected
      from public.exercise_lexemes el
     where el.exercise_id = ex.id
       and el.role = case when ex.type = 'fill_blank' then 'blank_answer' else 'subject' end
     limit 1;
    return v_expected is not null and p_answer = v_expected;
  elsif ex.type = 'word_bank' then
    v_accepted := public.pb_accepted_texts(ex.sentence_id, c.target_lang, c.target_dialect);
    return v_accepted is not null and public.pb_grade_text(p_answer, v_accepted) = 'correct';
  elsif ex.type = 'type_translation' then
    if ex.payload ->> 'direction' = 'target_to_source' then
      v_accepted := public.pb_accepted_texts(ex.sentence_id, c.source_lang, c.source_dialect);
    else
      v_accepted := public.pb_accepted_texts(ex.sentence_id, c.target_lang, c.target_dialect);
    end if;
    return v_accepted is not null and public.pb_grade_text(p_answer, v_accepted) <> 'wrong';
  elsif ex.type = 'listen_type' then
    v_accepted := public.pb_accepted_texts(ex.sentence_id, c.target_lang, c.target_dialect);
    return v_accepted is not null and public.pb_grade_text(p_answer, v_accepted[1:1]) <> 'wrong';
  end if;
  return false;
end
$$;

-- ------------------------------------------------------------------ recording a finished run
-- Internal: writes progress, daily activity and the coin payout for an already verified result.
-- Stamp: gold >= 95 %, silver >= 80 %, otherwise bronze. Coins: 10 for the first completion of a lesson,
-- 5 for each later stamp upgrade, nothing for a repeat at the same level.
create function public.pb_record_lesson_run(p_user uuid, p_lesson_id uuid, p_correct integer, p_total integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_accuracy numeric := round(p_correct::numeric / p_total, 3);
  v_stamp public.stamp_level;
  v_old public.lesson_progress;
  v_coins integer := 0;
  v_first boolean := false;
  v_tz text;
  v_today date;
begin
  -- the lesson must belong to a beta/live course (this function bypasses RLS, so check it here)
  if not exists (
    select 1 from public.lessons l
      join public.units u on u.id = l.unit_id
      join public.courses c on c.id = u.course_id
     where l.id = p_lesson_id and c.status in ('beta', 'live')
  ) then
    raise exception 'lesson not found' using errcode = 'P0002';
  end if;

  v_stamp := case when v_accuracy >= 0.95 then 'gold' when v_accuracy >= 0.8 then 'silver' else 'bronze' end;

  select * into v_old from public.lesson_progress where user_id = p_user and lesson_id = p_lesson_id for update;
  if not found then
    v_first := true;
    v_coins := 10;
    insert into public.lesson_progress (user_id, lesson_id, stamp, best_accuracy)
      values (p_user, p_lesson_id, v_stamp, v_accuracy);
  else
    if v_stamp > v_old.stamp then v_coins := 5; end if;
    update public.lesson_progress
       set stamp = greatest(stamp, v_stamp),
           best_accuracy = greatest(best_accuracy, v_accuracy),
           completions = completions + 1,
           last_completed_at = now()
     where user_id = p_user and lesson_id = p_lesson_id;
  end if;

  if v_coins > 0 then
    insert into public.wallet_ledger (user_id, delta, reason, ref)
      values (p_user, v_coins, case when v_first then 'lesson_first' else 'stamp_upgrade' end, p_lesson_id);
  end if;

  select timezone into v_tz from public.profiles where id = p_user;
  begin
    v_today := (now() at time zone coalesce(v_tz, 'UTC'))::date;
  exception when invalid_parameter_value then
    v_today := (now() at time zone 'UTC')::date;
  end;
  insert into public.daily_activity (user_id, local_date, lessons_done)
    values (p_user, v_today, 1)
    on conflict (user_id, local_date) do update set lessons_done = public.daily_activity.lessons_done + 1;

  return jsonb_build_object(
    'stamp', (select stamp from public.lesson_progress where user_id = p_user and lesson_id = p_lesson_id),
    'accuracy', v_accuracy,
    'correct', p_correct,
    'total', p_total,
    'coins_awarded', v_coins,
    'first_completion', v_first
  );
end
$$;

revoke all on function public.pb_record_lesson_run(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.pb_grade_exercise(uuid, text) from public, anon, authenticated;
revoke all on function public.pb_accepted_texts(uuid, text, text) from public, anon, authenticated;

-- ------------------------------------------------------------------ complete_lesson (verified)
-- p_answers = [{"exercise_id": uuid, "answer": text}, ...]: the FIRST attempt of each exercise the learner
-- played. An exercise with no answer counts as wrong. A lesson with nothing playable counts as one correct
-- answer (it must then be sent with an empty list), so it cannot lock the path.
drop function public.complete_lesson(uuid, jsonb);
create function public.complete_lesson(p_lesson_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_playable uuid[];
  v_item jsonb;
  v_id uuid;
  v_seen uuid[] := '{}';
  v_correct integer := 0;
  v_total integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'array' or jsonb_array_length(p_answers) > 200 then
    raise exception 'answers must be a list of {"exercise_id", "answer"}' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.lessons l
      join public.units u on u.id = l.unit_id
      join public.courses c on c.id = u.course_id
     where l.id = p_lesson_id and c.status in ('beta', 'live')
  ) then
    raise exception 'lesson not found' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(x.id), '{}') into v_playable
    from public.exercises x
   where x.lesson_id = p_lesson_id and public.pb_playable_type(x.type);

  for v_item in select * from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(v_item) is distinct from 'object'
       or jsonb_typeof(v_item -> 'exercise_id') is distinct from 'string'
       or jsonb_typeof(v_item -> 'answer') is distinct from 'string'
       or length(v_item ->> 'answer') > 2000 then
      raise exception 'each answer must be {"exercise_id": text, "answer": text}' using errcode = '22023';
    end if;
    begin
      v_id := (v_item ->> 'exercise_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'bad exercise id' using errcode = '22023';
    end;
    if not (v_id = any (v_playable)) or v_id = any (v_seen) then
      raise exception 'answers must be unique and belong to the lesson' using errcode = '22023';
    end if;
    v_seen := v_seen || v_id;
    if public.pb_grade_exercise(v_id, v_item ->> 'answer') then
      v_correct := v_correct + 1;
    end if;
  end loop;

  v_total := coalesce(array_length(v_playable, 1), 0);
  if v_total = 0 then
    v_correct := 1;
    v_total := 1;
  end if;

  return public.pb_record_lesson_run(v_user, p_lesson_id, v_correct, v_total);
end
$$;

revoke all on function public.complete_lesson(uuid, jsonb) from public, anon;
grant execute on function public.complete_lesson(uuid, jsonb) to authenticated;

-- ------------------------------------------------------------------ guest progress import
-- Progress played as a guest has no verifiable answers: it is recorded (so the path and stamps carry over)
-- but pays nothing. p_items = [{"lesson_id": uuid, "accuracy": 0..1}, ...]
create function public.import_guest_progress(p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_item jsonb;
  v_lesson uuid;
  v_acc numeric;
  v_stamp public.stamp_level;
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 300 then
    raise exception 'items must be a list of {"lesson_id", "accuracy"}' using errcode = '22023';
  end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) is distinct from 'object'
       or jsonb_typeof(v_item -> 'lesson_id') is distinct from 'string'
       or jsonb_typeof(v_item -> 'accuracy') is distinct from 'number' then
      raise exception 'bad item' using errcode = '22023';
    end if;
    begin
      v_lesson := (v_item ->> 'lesson_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'bad lesson id' using errcode = '22023';
    end;
    v_acc := round(least(greatest((v_item ->> 'accuracy')::numeric, 0), 1), 3);
    v_stamp := case when v_acc >= 0.95 then 'gold' when v_acc >= 0.8 then 'silver' else 'bronze' end;
    if exists (
      select 1 from public.lessons l
        join public.units u on u.id = l.unit_id
        join public.courses c on c.id = u.course_id
       where l.id = v_lesson and c.status in ('beta', 'live')
    ) then
      insert into public.lesson_progress (user_id, lesson_id, stamp, best_accuracy)
        values (v_user, v_lesson, v_stamp, v_acc)
        on conflict (user_id, lesson_id) do update
          set stamp = greatest(public.lesson_progress.stamp, excluded.stamp),
              best_accuracy = greatest(public.lesson_progress.best_accuracy, excluded.best_accuracy);
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end
$$;

revoke all on function public.import_guest_progress(jsonb) from public, anon;
grant execute on function public.import_guest_progress(jsonb) to authenticated;

-- ------------------------------------------------------------------ admin test tools
-- profiles.is_admin can only be changed by the project owner (SQL editor / service role): clients have no
-- UPDATE grant on it. To switch the tools off for everyone: update public.profiles set is_admin = false.
alter table public.profiles add column is_admin boolean not null default false;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false)
$$;

create function public.pb_require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return auth.uid();
end
$$;

-- A perfect run of one lesson, as if it had been played (coins and stamps behave normally).
create function public.admin_complete_lesson(p_lesson_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return public.pb_record_lesson_run(public.pb_require_admin(), p_lesson_id, 1, 1);
end
$$;

-- A perfect run of every lesson of a unit, in path order. Returns how many lessons were completed.
create function public.admin_complete_unit(p_unit_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_admin();
  v_lesson uuid;
  v_count integer := 0;
begin
  for v_lesson in select l.id from public.lessons l where l.unit_id = p_unit_id order by l.sort loop
    perform public.pb_record_lesson_run(v_user, v_lesson, 1, 1);
    v_count := v_count + 1;
  end loop;
  return v_count;
end
$$;

-- Forget the admin's own progress, activity and coins so a flow can be tested from scratch.
create function public.admin_reset_my_progress()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.pb_require_admin();
begin
  delete from public.lesson_progress where user_id = v_user;
  delete from public.daily_activity where user_id = v_user;
  delete from public.wallet_ledger where user_id = v_user;
end
$$;

revoke all on function public.pb_require_admin() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.admin_complete_lesson(uuid) from public, anon;
revoke all on function public.admin_complete_unit(uuid) from public, anon;
revoke all on function public.admin_reset_my_progress() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_complete_lesson(uuid) to authenticated;
grant execute on function public.admin_complete_unit(uuid) to authenticated;
grant execute on function public.admin_reset_my_progress() to authenticated;
