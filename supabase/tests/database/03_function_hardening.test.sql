-- Every function of schema v2 pins its search_path (Supabase linter 0011: function_search_path_mutable).
begin;
select no_plan();

select is_empty(
  $$select p.proname
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('exercise_payload_valid', 'lang_rank', 'dialect_rank', 'get_course_tree', 'get_lesson')
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')$$,
  'all schema v2 functions have a fixed search_path'
);

-- pinning the path must not change behaviour
select is(public.lang_rank('es', 'es', 'es'), 1, 'lang_rank still works');
select is(public.dialect_rank('en-GB', 'en-GB'), 0, 'dialect_rank still works');
select is(public.exercise_payload_valid('match_pairs', '{"pair_count": 4}'), true, 'payload validation still works');

select * from finish();
rollback;
